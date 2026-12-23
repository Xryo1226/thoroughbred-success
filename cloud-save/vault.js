/* Local append-only backups and crash journal. No credentials are stored. */
(function(root){'use strict';
const C=root.TSCloudCore, DB='ts-cloud-vault1', STORE='snapshots';
function open(){return new Promise((res,rej)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE,{keyPath:'id'});q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);q.onblocked=()=>rej(Error('バックアップDBが他の画面で使用中です。'))})}
async function tx(mode,fn){const db=await open();try{return await new Promise((res,rej)=>{const t=db.transaction(STORE,mode);let req;try{req=fn(t.objectStore(STORE))}catch(e){t.abort();rej(e);return}t.oncomplete=()=>res(req.result);t.onabort=t.onerror=()=>rej(t.error||req.error||Error('バックアップ保存失敗'));})}finally{db.close()}}
const get=id=>tx('readonly',s=>s.get(id)), list=()=>tx('readonly',s=>s.getAll());
async function add(kind,body){const id=Date.now()+'-'+crypto.randomUUID(),record={id,kind,at:new Date().toISOString(),body:JSON.stringify(body)};await tx('readwrite',s=>s.add(record));const check=await get(id);if(check?.body!==record.body||check.kind!==kind)throw Error('バックアップの読み戻し確認に失敗しました。');return id}
async function backup(storage,uid,reason){return add('local',{uid,reason,keys:C.capture(storage,uid,true),meta:storage.getItem(C.META)})}
async function journal(storage,fromUid,toUid,target,nextMeta,expectedBefore){if(storage.getItem(C.JOURNAL))throw Error('先に未完了の復旧を行ってください。');const before=C.capture(storage,fromUid,true);
 if(expectedBefore&&C.canonical(before)!==expectedBefore)throw Error('保存内容が変更されました。やり直してください。'); const record={fromUid,toUid,before, target:C.rawKeys(target,toUid),previousMeta:storage.getItem(C.META),nextMeta};
 const id=await add('journal',record);
 if(C.canonical(C.capture(storage,fromUid,true))!==C.canonical(before)||storage.getItem(C.META)!==record.previousMeta)throw Error('別の画面で変更されました。データは変更していません。');
 storage.setItem(C.JOURNAL,id);if(storage.getItem(C.JOURNAL)!==id)throw Error('復旧マーカーを保存できません。');return {id,record};
}
function finish(storage,id,record){if(storage.getItem(C.JOURNAL)!==id)throw Error('復旧マーカーが一致しません。');C.applyMap(storage,record.target,record.toUid);C.setMeta(storage,record.nextMeta);storage.removeItem(C.JOURNAL)}
async function recovery(storage,currentUid){const id=storage.getItem(C.JOURNAL);if(!id)return 'none';const entry=await get(id);if(!entry||entry.kind!=='journal')throw Error('復旧記録が見つかりません。元の端末データを確認してください。');const r=JSON.parse(entry.body),direction=C.recoveryDirection(r,currentUid);
 if(direction==='finish')finish(storage,id,r);else{C.applyMap(storage,r.before,r.fromUid,true);C.setMeta(storage,r.previousMeta);storage.removeItem(C.JOURNAL)}return direction;
}
root.TSCloudVault={add,get,list,backup,journal,finish,recovery};
})(globalThis);
