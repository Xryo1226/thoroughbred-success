/* Local append-only backups and crash journal. No credentials are stored. */
(function(root){'use strict';
const C=root.TSCloudCore, DB='ts-cloud-vault1', STORE='snapshots';
function open(){return new Promise((res,rej)=>{const q=indexedDB.open(DB,1);q.onupgradeneeded=()=>q.result.createObjectStore(STORE,{keyPath:'id'});q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);q.onblocked=()=>rej(Error('バックアップDBが他の画面で使用中です。'))})}
async function tx(mode,fn){const db=await open();try{return await new Promise((res,rej)=>{const t=db.transaction(STORE,mode);let req;try{req=fn(t.objectStore(STORE))}catch(e){t.abort();rej(e);return}t.oncomplete=()=>res(req.result);t.onabort=t.onerror=()=>rej(t.error||req.error||Error('バックアップ保存失敗'));})}finally{db.close()}}
const get=id=>tx('readonly',s=>s.get(id)), list=()=>tx('readonly',s=>s.getAll());
async function add(kind,body){const id=Date.now()+'-'+crypto.randomUUID(),record={id,kind,at:new Date().toISOString(),body:JSON.stringify(body)};await tx('readwrite',s=>s.add(record));const check=await get(id);if(check?.body!==record.body||check.kind!==kind)throw Error('バックアップの読み戻し確認に失敗しました。');return id}
// Called exclusively under the game Web Lock. Old clients never write these physical keys.
async function ensureNamespace(raw,uid=null){
 const active=raw.getItem(C.ACTIVE);
 if(active!==null){const storage=C.namespace(raw,active),entry=await get(active);
  if(entry?.kind!=='local'||storage.getItem(C.INITIAL)!==active)throw Error('初回保護記録を確認できません。元データは保持します。');
  return storage;
 }
 if(C.hasOrphan(raw)||raw.getItem(C.JOURNAL)||(await list()).some(e=>e.kind==='boot'))throw Error('未完了の保護領域または旧移行記録があります。書き出して復旧してください。');
 const keys=C.capture(raw,null,true),meta=raw.getItem(C.META),expected=C.canonical(keys);
 const id=await add('local',{uid,reason:'v1.10.67 初回起動前・旧領域隔離',keys,meta});
 if(raw.getItem(C.ACTIVE)!==null||C.canonical(C.capture(raw,null,true))!==expected||raw.getItem(C.JOURNAL))throw Error('旧版の保存内容が変わりました。旧版画面を閉じて再試行してください。');
 const staged=C.namespace(raw,id,true);
 try{C.applyMap(staged,keys,null,true);staged.setItem(C.INITIAL,id);staged.setItem(C.BOOT,Object.keys(keys).length===0?'fresh':'existing');
  if(C.canonical(C.capture(staged,null,true))!==expected||C.canonical(C.capture(raw,null,true))!==expected||raw.getItem(C.ACTIVE)!==null||raw.getItem(C.JOURNAL))throw Error('隔離コピー確認失敗');
  raw.setItem(C.ACTIVE,id);
  if(raw.getItem(C.ACTIVE)!==id)throw Error('保護領域の確定に失敗');
 }catch(e){if(raw.getItem(C.ACTIVE)===null){try{for(let i=staged.length-1;i>=0;i--)staged.removeItem(staged.key(i))}catch{}}throw e}
 return C.namespace(raw,id);
}
// A fresh namespace is allowed to initialize exactly once; a crash before the first save is fail-closed.
async function preparePlay(storage,raw=null){
 const keys=C.capture(storage,null,true),initial=await get(storage.getItem(C.INITIAL));
 if(initial?.kind!=='local')throw Error('初回保護記録が見つかりません。');
 const initialKeys=JSON.parse(initial.body).keys,rows=await list(),used=rows.some(e=>e.kind==='boot'&&JSON.parse(e.body).namespace===storage.id);
 const fresh=storage.getItem(C.BOOT)==='fresh'&&!used&&Object.keys(keys).length===0&&Object.keys(initialKeys).length===0;
 if(fresh&&raw&&Object.keys(C.capture(raw,null,true)).length)throw Error("旧版側に未移行データがあります。初期化せず、セーブ管理で確認してください。");
 if(!fresh)C.startupComplete(keys);
 if(!used)await add('boot',{namespace:storage.id});
 storage.setItem(C.BOOT,'started');return fresh;
}
async function verifyLegacy(raw,storage,uid,all){
 if(!C.validUid(uid)||storage.id!==raw.getItem(C.ACTIVE)||storage.getItem(C.INITIAL)!==storage.id)throw Error('同一ブラウザ・実認証を確認できません。');
 const initial=await get(storage.id);if(initial?.kind!=='local')throw Error('旧版の初回保護記録がありません。');
 const saved=JSON.parse(initial.body);
 if(saved.uid!==uid)throw Error('旧版作成時の本人UIDを確認できません。原本を保持し、個別復旧してください。');
 if((await list()).some(e=>e.kind==='journal'&&e.at>=initial.at&&(()=>{const r=JSON.parse(e.body);return r.fromUid!==r.toUid})()))throw Error('初回保護後にアカウントが切り替わっています。');
 if(C.canonical(C.capture(raw,null,true))!==C.canonical(all)||Object.keys(all).some(k=>!C.allowed(k,uid)))throw Error('旧版原本またはUIDが一致しません。');
 return C.legacyBranchTarget(C.capture(storage,uid,true),all,uid);
}
async function legacyJournal(raw,storage,uid,all,readUid,expected){
 verified(readUid,uid);const target=await verifyLegacy(raw,storage,uid,all);verified(readUid,uid);
 const j=await journal(storage,uid,uid,target,null,expected,{legacyBranch:true});
 // If legacy tab changed after confirmation, leave journal for rollback, never apply stale selection.
 verified(readUid,uid);if(C.canonical(C.capture(raw,null,true))!==C.canonical(all))throw Error('旧版原本が変更されました。未完了移行を復旧してください。');
 return j;
}
async function legacyChanged(raw){const id=raw.getItem(C.ACTIVE);if(!id)return false;const record=await get(id);if(record?.kind!=='local')throw Error('初回保護記録が見つかりません。');return C.canonical(JSON.parse(record.body).keys)!==C.canonical(C.capture(raw,null,true))}
async function backup(storage,uid,reason){return add('local',{uid,reason,keys:C.capture(storage,uid,true),meta:storage.getItem(C.META)})}
async function journal(storage,fromUid,toUid,target,nextMeta,expectedBefore,{legacyBranch=false}={}){if((fromUid!==null&&!C.validUid(fromUid))||(toUid!==null&&!C.validUid(toUid)))throw Error('認証未確認です。');if(storage.getItem(C.JOURNAL))throw Error('先に未完了の復旧を行ってください。');const before=C.capture(storage,fromUid,true);
 if(expectedBefore&&C.canonical(before)!==expectedBefore)throw Error('保存内容が変更されました。やり直してください。');
 const plan=C.restorePlan(before,target,fromUid,toUid,{explicitDeletes:C.explicitDeletes(before,target),legacyBranch});const record={version:2,...legacyBranch?{legacyBranch:true}:{},fromUid,toUid,before,target:plan.desired,remove:plan.remove,previousMeta:storage.getItem(C.META),nextMeta};
 const id=await add('journal',record);
 if(storage.getItem(C.JOURNAL)||C.canonical(C.capture(storage,fromUid,true))!==C.canonical(before)||storage.getItem(C.META)!==record.previousMeta)throw Error('別の画面で変更されました。データは変更していません。');
 storage.setItem(C.JOURNAL,id);if(storage.getItem(C.JOURNAL)!==id)throw Error('復旧マーカーを保存できません。');return {id,record};
}
function verified(readUid,expected){if(typeof readUid!=='function'||readUid()!==expected)throw Error('実際のアカウントと復旧先が一致しないため停止しました。')}
function finish(storage,id,record,readUid){verified(readUid,record.toUid);if(storage.getItem(C.JOURNAL)!==id||record.version!==2)throw Error('復旧マーカーまたは移行形式が一致しません。');const plan=C.restorePlan(record.before,record.target,record.fromUid,record.toUid,{explicitDeletes:C.explicitDeletes(record.before,record.target),legacyBranch:record.legacyBranch===true});if(JSON.stringify(plan.remove)!==JSON.stringify(record.remove))throw Error('削除計画が不正です。');C.applyMap(storage,plan.desired,record.toUid,false,plan.remove);verified(readUid,record.toUid);C.setMeta(storage,record.nextMeta);storage.removeItem(C.JOURNAL)}
async function recovery(storage,readUid){const id=storage.getItem(C.JOURNAL);if(!id)return 'none';const entry=await get(id);if(!entry||entry.kind!=='journal')throw Error('復旧記録が見つかりません。元の端末データを確認してください。');const r=JSON.parse(entry.body);if(typeof readUid!=='function')throw Error('実際の認証を確認できないため停止しました。');const uid=readUid(),direction=C.recoveryDirection(r,uid);
 if(direction==='finish')finish(storage,id,r,readUid);else{verified(readUid,r.fromUid);if(storage.getItem(C.JOURNAL)!==id)throw Error('復旧記録が変更されました。');const before=C.rawKeys(r.before,r.fromUid,true),introduced=Object.keys(r.target||{}).filter(k=>!Object.hasOwn(before,k));C.applyMap(storage,before,r.fromUid,true,introduced);verified(readUid,r.fromUid);C.setMeta(storage,r.previousMeta);storage.removeItem(C.JOURNAL)}return direction;
}
root.TSCloudVault={apiVersion:5,preparePlay,verifyLegacy,legacyJournal,ensureNamespace,legacyChanged,add,get,list,backup,journal,finish,recovery};
})(globalThis);
