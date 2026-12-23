/* IndexedDB live saves + append-only backups. Keep both legacy localStorage generations untouched. */
(function(root){'use strict';
const C=root.TSCloudCore, DB='ts-cloud-vault1', STORE='snapshots', LIVE='live68', LIVE_ID='active', IDB_MARKER='ts-cloud-idb68';
const control=k=>[C.META,C.JOURNAL,C.INITIAL,C.BOOT].includes(k);
const validKey=k=>C.allowed(k,null,true)||control(k);
function open(){return new Promise((res,rej)=>{const q=indexedDB.open(DB,2);let blocked=false;
 q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains(STORE))d.createObjectStore(STORE,{keyPath:'id'});if(!d.objectStoreNames.contains(LIVE))d.createObjectStore(LIVE,{keyPath:'id'})};
 q.onsuccess=()=>{if(blocked){q.result.close();return}res(q.result)};q.onerror=()=>rej(q.error);q.onblocked=()=>{blocked=true;rej(Error('旧版の画面をすべて閉じてから再読み込みしてください。'))}})}
function transaction(db,names,mode){if(mode==='readwrite'){try{return db.transaction(names,mode,{durability:'strict'})}catch{}}return db.transaction(names,mode)}
async function tx(mode,fn,store=STORE){const db=await open();try{return await new Promise((res,rej)=>{const t=transaction(db,store,mode);let req;try{req=fn(t.objectStore(store))}catch(e){t.abort();rej(e);return}t.oncomplete=()=>res(req.result);t.onabort=t.onerror=()=>rej(t.error||req.error||Error('バックアップ保存失敗'));})}finally{db.close()}}
const get=id=>tx('readonly',s=>s.get(id)), list=()=>tx('readonly',s=>s.getAll()), liveRecord=()=>tx('readonly',s=>s.get(LIVE_ID),LIVE);
async function add(kind,body){const id=Date.now()+'-'+crypto.randomUUID(),record={id,kind,at:new Date().toISOString(),body:JSON.stringify(body)};await tx('readwrite',s=>s.add(record));const check=await get(id);if(check?.body!==record.body||check.kind!==kind)throw Error('バックアップの読み戻し確認に失敗しました。');return id}
function readAll(storage){const out=Object.create(null);for(let i=0;i<storage.length;i++){const k=storage.key(i);if(validKey(k)){const v=storage.getItem(k);if(v!==null)out[k]=v}}return out}
function dataText(o){return JSON.stringify(Object.fromEntries(Object.entries(o).sort(([a],[b])=>a<b?-1:a>b?1:0)))}
function checkLive(r){if(!r||r.id!==LIVE_ID||r.format!==1||typeof r.namespace!=='string'||!/^\d+-[a-f0-9-]{36}$/.test(r.namespace)||!Number.isSafeInteger(r.revision)||r.revision<0||!r.values||typeof r.values!=='object'||Array.isArray(r.values)||Object.entries(r.values).some(([k,v])=>!validKey(k)||typeof v!=='string')||r.values[C.INITIAL]!==r.namespace)throw Error('IndexedDBの保存情報が欠損しています。元の保存は変更しません。');return r}
async function createLive(r){const db=await open();try{await new Promise((res,rej)=>{const t=transaction(db,[LIVE,STORE],'readwrite');t.oncomplete=()=>res();t.onabort=t.onerror=()=>rej(t.error||Error('新保存領域を作成できません。'));try{t.objectStore(LIVE).add(r);t.objectStore(STORE).add({id:'idb68-'+r.namespace,kind:'idb-active',at:new Date().toISOString(),body:JSON.stringify({namespace:r.namespace})})}catch(e){t.abort();rej(e)}})}finally{db.close()}}
async function writeLive(namespace,revision,values){const db=await open();try{await new Promise((res,rej)=>{const t=transaction(db,LIVE,'readwrite'),s=t.objectStore(LIVE),q=s.get(LIVE_ID);let error;
 t.oncomplete=()=>res();t.onabort=t.onerror=()=>rej(error||t.error||Error('端末への保存に失敗しました。'));
 q.onsuccess=()=>{try{const r=checkLive(q.result);if(r.namespace!==namespace||r.revision!==revision)throw Error('別画面で保存が更新されました。');s.put({...r,revision:revision+1,values})}catch(e){error=e;t.abort()}};
 })}finally{db.close()}}
function memory(r,writable=false){
 checkLive(r);let values=Object.assign(Object.create(null),r.values),revision=r.revision,dirty=false,flight=null,failure=null,queued=false,listener=null,closed=false;
 const notify=()=>{try{listener?.({pending:dirty||!!flight,error:failure})}catch{}};
 const schedule=()=>{if(queued||flight||failure||!dirty)return;queued=true;queueMicrotask(()=>{queued=false;flush().catch(()=>{})})};
 async function drain(){while(dirty){dirty=false;const snapshot={...values};try{await writeLive(r.namespace,revision,snapshot);revision++}catch(e){dirty=true;failure=e;throw e}}}
 function flush(){if(failure)return Promise.reject(failure);if(!dirty&&!flight)return Promise.resolve();if(!flight){flight=drain().finally(()=>{flight=null;notify();if(dirty&&!failure)schedule()});notify()}return flight}
 const mutate=(k,v,remove=false)=>{if(!writable||closed||failure||!validKey(k))throw failure||Error('書き込みできない保存領域です。');if(remove?!Object.hasOwn(values,k):values[k]===v)return;if(remove)delete values[k];else values[k]=v;dirty=true;notify();schedule()};
 return {id:r.namespace,isIDB:true,get length(){return Object.keys(values).length},key:i=>Object.keys(values)[i]??null,getItem:k=>Object.hasOwn(values,k)?values[k]:null,setItem:(k,v)=>mutate(k,String(v)),removeItem:k=>mutate(k,null,true),flush,get saving(){return dirty||!!flight},get failure(){return failure},onSave(fn){listener=fn;notify()},close(){closed=true;return flush()},snapshot:()=>({...values})}
}
async function readNamespace(raw){const r=await liveRecord();if(r)return memory(r);if(raw.getItem(IDB_MARKER)||(await list()).some(e=>e.kind==='idb-active'))throw Error('IndexedDBの保存本体が見つかりません。初期化せず復旧してください。');return C.readStorage(raw)}
// Called exclusively under the same game Web Lock as v1.10.67. No copying to localStorage.
async function ensureNamespace(raw,uid=null){
 const existing=await liveRecord();if(existing){const r=checkLive(existing),e=await get(r.namespace);if(e?.kind!=='local')throw Error('初回保護記録が見つかりません。');return memory(r,true)}
 const rows=await list();if(raw.getItem(IDB_MARKER)||rows.some(e=>e.kind==='idb-active'))throw Error('移行済みの保存本体が欠損しました。初期化しません。');
 const previous=raw.getItem(C.ACTIVE),legacy=C.capture(raw,null,true);let id,values,source;
 if(previous!==null){
  const s=C.namespace(raw,previous),entry=await get(previous);if(entry?.kind!=='local'||s.getItem(C.INITIAL)!==previous)throw Error('旧保護領域を確認できません。元データは保持します。');
  id=previous;source=s;values=readAll(s);
  if(!values[C.JOURNAL]&&values[C.BOOT]!=='fresh')C.startupComplete(C.capture(s,null,true));
  await add('local',{uid,reason:'v1.10.68 旧保護領域の完全退避',keys:C.capture(s,null,true),meta:s.getItem(C.META)});
 }else{
  if(raw.getItem(C.JOURNAL)||rows.some(e=>e.kind==='boot'))throw Error('旧版の移行記録を確認してください。原本を保持します。');
  // A quota-failed v67 migration may leave a *partial identical* copy. Never choose divergent staged data.
  for(let i=0;i<raw.length;i++){const k=raw.key(i);if(!k?.startsWith(C.PREFIX))continue;const end=k.indexOf(':',C.PREFIX.length),ns=k.slice(C.PREFIX.length,end),logical=k.slice(end+1),record=rows.find(e=>e.id===ns&&e.kind==='local');
   if(end<0||!record||dataText(JSON.parse(record.body).keys)!==dataText(legacy)||(!control(logical)&&legacy[logical]!==raw.getItem(k))||(control(logical)&&![C.INITIAL,C.BOOT].includes(logical))||(logical===C.INITIAL&&raw.getItem(k)!==ns)||(logical===C.BOOT&&!['fresh','existing'].includes(raw.getItem(k))))throw Error('未確定の別保存があるため自動移行しません。原本を保持します。');
  }
  if(Object.keys(legacy).length)C.startupComplete(legacy);
  id=await add('local',{uid,reason:'v1.10.68 初回起動前・旧領域隔離',keys:legacy,meta:raw.getItem(C.META)});
  values={...legacy,[C.INITIAL]:id,[C.BOOT]:Object.keys(legacy).length?'existing':'fresh'};
 }
 const expected=dataText(values),oldText=dataText(legacy);
 if(raw.getItem(C.ACTIVE)!==previous||dataText(C.capture(raw,null,true))!==oldText||(source&&dataText(readAll(source))!==expected)||(!source&&raw.getItem(C.JOURNAL)))throw Error('旧版保存が変更されました。元の画面を閉じて再試行してください。');
 const r={id:LIVE_ID,format:1,namespace:id,revision:0,values};
 await createLive(r);
 const check=checkLive(await liveRecord());if(check.namespace!==id||dataText(check.values)!==expected)throw Error('IndexedDB移行の読み戻し確認に失敗しました。');
 // Optional tiny loss-detection marker; quota errors cannot block valid migration. No old keys are removed.
 try{raw.setItem(IDB_MARKER,id)}catch{}
 return memory(check,true)
}
async function emergency(raw,storage=null){const result={format:'ts-emergency-raw68',legacy:C.capture(raw,null,true),protected:{},indexedDB:null,session:null};
 for(let i=0;i<raw.length;i++){const k=raw.key(i);if(k===C.ACTIVE||k===IDB_MARKER||k?.startsWith(C.PREFIX))result.protected[k]=raw.getItem(k)}
 if(storage?.snapshot)result.session=storage.snapshot();try{result.indexedDB=await liveRecord()||null}catch{}return result}
// A fresh namespace is allowed to initialize exactly once; a crash before the first save is fail-closed.
async function preparePlay(storage,raw=null){
 const keys=C.capture(storage,null,true),initial=await get(storage.getItem(C.INITIAL));
 if(initial?.kind!=='local')throw Error('初回保護記録が見つかりません。');
 const initialKeys=JSON.parse(initial.body).keys,rows=await list(),used=rows.some(e=>e.kind==='boot'&&JSON.parse(e.body).namespace===storage.id);
 const fresh=storage.getItem(C.BOOT)==='fresh'&&!used&&Object.keys(keys).length===0&&Object.keys(initialKeys).length===0;
 if(fresh&&raw&&Object.keys(C.capture(raw,null,true)).length)throw Error("旧版側に未移行データがあります。初期化せず、セーブ管理で確認してください。");
 if(!fresh)C.startupComplete(keys);
 if(!used)await add('boot',{namespace:storage.id});
 storage.setItem(C.BOOT,'started');await storage.flush?.();return fresh;
}
async function verifyLegacy(raw,storage,uid,all){
 if(!C.validUid(uid)||storage.id!==(storage.isIDB?(await liveRecord())?.namespace:raw.getItem(C.ACTIVE))||storage.getItem(C.INITIAL)!==storage.id)throw Error('同一ブラウザ・実認証を確認できません。');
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
async function legacyChanged(raw){const id=(await liveRecord())?.namespace||raw.getItem(C.ACTIVE);if(!id)return false;const record=await get(id);if(record?.kind!=='local')throw Error('初回保護記録が見つかりません。');return C.canonical(JSON.parse(record.body).keys)!==C.canonical(C.capture(raw,null,true))}
async function backup(storage,uid,reason){await storage.flush?.();return add('local',{uid,reason,keys:C.capture(storage,uid,true),meta:storage.getItem(C.META)})}
async function journal(storage,fromUid,toUid,target,nextMeta,expectedBefore,{legacyBranch=false}={}){if((fromUid!==null&&!C.validUid(fromUid))||(toUid!==null&&!C.validUid(toUid)))throw Error('認証未確認です。');if(storage.getItem(C.JOURNAL))throw Error('先に未完了の復旧を行ってください。');await storage.flush?.();const before=C.capture(storage,fromUid,true);
 if(expectedBefore&&C.canonical(before)!==expectedBefore)throw Error('保存内容が変更されました。やり直してください。');
 const plan=C.restorePlan(before,target,fromUid,toUid,{explicitDeletes:C.explicitDeletes(before,target),legacyBranch});const record={version:2,...legacyBranch?{legacyBranch:true}:{},fromUid,toUid,before,target:plan.desired,remove:plan.remove,previousMeta:storage.getItem(C.META),nextMeta};
 const id=await add('journal',record);
 if(storage.getItem(C.JOURNAL)||C.canonical(C.capture(storage,fromUid,true))!==C.canonical(before)||storage.getItem(C.META)!==record.previousMeta)throw Error('別の画面で変更されました。データは変更していません。');
 storage.setItem(C.JOURNAL,id);await storage.flush?.();if(storage.getItem(C.JOURNAL)!==id)throw Error('復旧マーカーを保存できません。');return {id,record};
}
function verified(readUid,expected){if(typeof readUid!=='function'||readUid()!==expected)throw Error('実際のアカウントと復旧先が一致しないため停止しました。')}
function finish(storage,id,record,readUid){verified(readUid,record.toUid);if(storage.getItem(C.JOURNAL)!==id||record.version!==2)throw Error('復旧マーカーまたは移行形式が一致しません。');const plan=C.restorePlan(record.before,record.target,record.fromUid,record.toUid,{explicitDeletes:C.explicitDeletes(record.before,record.target),legacyBranch:record.legacyBranch===true});if(JSON.stringify(plan.remove)!==JSON.stringify(record.remove))throw Error('削除計画が不正です。');C.applyMap(storage,plan.desired,record.toUid,false,plan.remove);verified(readUid,record.toUid);C.setMeta(storage,record.nextMeta);storage.removeItem(C.JOURNAL);return storage.flush?.()}
async function recovery(storage,readUid){const id=storage.getItem(C.JOURNAL);if(!id)return 'none';const entry=await get(id);if(!entry||entry.kind!=='journal')throw Error('復旧記録が見つかりません。元の端末データを確認してください。');const r=JSON.parse(entry.body);if(typeof readUid!=='function')throw Error('実際の認証を確認できないため停止しました。');const uid=readUid(),direction=C.recoveryDirection(r,uid);
 if(direction==='finish')await finish(storage,id,r,readUid);else{verified(readUid,r.fromUid);if(storage.getItem(C.JOURNAL)!==id)throw Error('復旧記録が変更されました。');const before=C.rawKeys(r.before,r.fromUid,true),introduced=Object.keys(r.target||{}).filter(k=>!Object.hasOwn(before,k));C.applyMap(storage,before,r.fromUid,true,introduced);verified(readUid,r.fromUid);C.setMeta(storage,r.previousMeta);storage.removeItem(C.JOURNAL);await storage.flush?.()}return direction;
}
root.TSCloudVault={apiVersion:6,readNamespace,emergency,preparePlay,verifyLegacy,legacyJournal,ensureNamespace,legacyChanged,add,get,list,backup,journal,finish,recovery};
})(globalThis);
