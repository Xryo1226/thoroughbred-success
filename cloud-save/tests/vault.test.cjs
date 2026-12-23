'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const C=require('../core.js');
global.TSCloudCore=C;
const {IDBFactory,IDBObjectStore}=require('fake-indexeddb');
let failAdd=false;
const realAdd=IDBObjectStore.prototype.add;
IDBObjectStore.prototype.add=function(...args){if(failAdd)throw Error('disk full');return realAdd.apply(this,args)};
const reset=()=>{global.indexedDB=new IDBFactory()};
test.beforeEach(reset);
require('../vault.js');const V=global.TSCloudVault;
const {storage,progress,rank}=require('./fixtures.cjs');
const original=progress('old'),target={...original},main=JSON.parse(target[C.ROOT]),world=JSON.parse(target[C.ROOT+'-world']);main.wallet110.cash=1;world.week=22;target[C.ROOT]=JSON.stringify(main);target[C.ROOT+'-world']=JSON.stringify(world);
test('verified immutable backup, no changes to live storage',async()=>{const s=storage(original);const id=await V.backup(s,'old','test');assert.deepEqual(JSON.parse((await V.get(id)).body).keys,original);assert.deepEqual({...C.capture(s,'old',true)},original)});
test('backup failure aborts journal, leaves originals untouched',async()=>{const s=storage(original);failAdd=true;try{await assert.rejects(V.journal(s,'old','old',target,null,C.canonical(original)),/disk full/);assert.equal(s.getItem(C.JOURNAL),null);assert.deepEqual({...C.capture(s,'old',true)},original)}finally{failAdd=false}});
test('quota/crash during multi-key apply preserves journal and restores exact original',async()=>{const s=storage(original);const j=await V.journal(s,'old','old',target,null,C.canonical(original));s.fail(C.ROOT+'-world');assert.throws(()=>V.finish(s,j.id,j.record,()=>'old'),/quota/);assert.equal(s.getItem(C.ROOT),target[C.ROOT]);assert.equal(s.getItem(C.JOURNAL),j.id);s.fail(null);assert.equal(await V.recovery(s,()=> 'old'),'rollback');assert.deepEqual({...C.capture(s,'old',true)},original);assert.equal(s.getItem(C.JOURNAL),null);assert.ok(await V.get(j.id))});
test('successful apply preserves prior backup and unrelated other account data',async()=>{const s=storage({...original,'unrelated':'kept','ts-rank-spark02-other':'kept'});const j=await V.journal(s,'old','old',target,null,C.canonical(C.capture(s,'old',true)));V.finish(s,j.id,j.record,()=>'old');assert.equal(s.getItem(C.ROOT),target[C.ROOT]);assert.equal(s.getItem('unrelated'),'kept');assert.equal(s.getItem('ts-rank-spark02-other'),'kept');assert.equal(JSON.parse((await V.get(j.id)).body).before[C.ROOT],original[C.ROOT]);});
test('interrupted account switch completes the target only if UID matches',async()=>{const s=storage(original),to={...C.filter(target,'new'),'ts-rank-spark02-new':JSON.stringify(rank(3))};const j=await V.journal(s,'old','new',to,null,C.canonical(original));await assert.rejects(V.recovery(s,()=> 'unknown'),/停止/);assert.equal(s.getItem(C.JOURNAL),j.id);assert.equal(await V.recovery(s,()=> 'new'),'finish');assert.equal(s.getItem('ts-rank-spark02-old'),original['ts-rank-spark02-old']);assert.equal(s.getItem('ts-rank-spark02-new'),JSON.stringify(rank(3)))});
test('data changed before journal creation is refused',async()=>{const s=storage(original);s.setItem(C.ROOT,target[C.ROOT]);await assert.rejects(V.journal(s,'old','old',target,null,C.canonical(original)),/変更/);assert.equal(s.getItem(C.JOURNAL),null)});

test('same UID recovery checks actual auth and rejects mismatches without changes',async()=>{const s=storage(original),j=await V.journal(s,'old','old',target,null,C.canonical(original));assert.throws(()=>V.finish(s,j.id,j.record,()=> 'other'),/停止/);await assert.rejects(V.recovery(s,()=> 'other'),/停止/);await assert.rejects(V.recovery(s,undefined),/停止/);assert.equal(s.getItem(C.JOURNAL),j.id);assert.deepEqual({...C.capture(s,'old',true)},original)});
test('explicit representative deletion is journalled, finish is authorized, rollback preserves it',async()=>{const {fresh,storage}=require('./fixtures.cjs'),before={...fresh(),[C.REP]:'horse1'},s=storage(before),temp=storage(before);C.setRepresentative(temp,null);const target=C.capture(temp,'old');const j=await V.journal(s,'old','old',target,null,C.canonical(before));assert.deepEqual(j.record.remove,[C.REP]);V.finish(s,j.id,j.record,()=> 'old');assert.equal(s.getItem(C.REP),null);assert.equal(s.getItem(C.ROOT),before[C.ROOT]);const t=storage(before),j2=await V.journal(t,'old','old',target,null,C.canonical(before));C.applyMap(t,j2.record.target,'old',false,j2.record.remove);assert.equal(t.getItem(C.REP),null);await V.recovery(t,()=> 'old');assert.equal(t.getItem(C.REP),'horse1');assert.equal(t.getItem(C.REP_ACTION),null)});

test('old tab cannot overwrite isolated restored save; both generations retained',async()=>{
 const raw=storage(original),active=await V.ensureNamespace(raw,'old');
 assert.deepEqual({...C.capture(active,'old',true)},original);
 const marker=active.id;assert.ok(marker);assert.equal(raw.getItem(C.ACTIVE),null);assert.equal(await V.legacyChanged(raw),false);
 const j=await V.journal(active,'old','old',target,null,C.canonical(original));await V.finish(active,j.id,j.record,()=> 'old');
 raw.setItem(C.ROOT,original[C.ROOT]);raw.setItem(C.ROOT+'-world',JSON.stringify({...JSON.parse(original[C.ROOT+'-world']),week:23}));
 assert.equal(active.getItem(C.ROOT),target[C.ROOT]);assert.equal(active.getItem(C.ROOT+'-world'),target[C.ROOT+'-world']);
 assert.equal(raw.getItem(C.ROOT),original[C.ROOT]);assert.equal(await V.legacyChanged(raw),true);
 assert.equal(JSON.parse((await V.get(marker)).body).keys[C.ROOT],original[C.ROOT]);
 assert.equal((await V.ensureNamespace(raw,'old')).getItem(C.ROOT),target[C.ROOT]);
});
test('IDB failure prevents initial namespace activation and all source writes',async()=>{
 const raw=storage(original);failAdd=true;try{await assert.rejects(V.ensureNamespace(raw,'old'),/disk full/);assert.equal(raw.getItem(C.ACTIVE),null);assert.deepEqual({...C.capture(raw,'old',true)},original);assert.equal(C.hasOrphan(raw),false)}finally{failAdd=false}
});
test('localStorage quota does not block IndexedDB activation, no old keys removed',async()=>{
 const raw=storage(original);raw.fail('ts-cloud-idb68');const a=await V.ensureNamespace(raw,'old');assert.equal(raw.getItem(C.ACTIVE),null);assert.equal(C.hasOrphan(raw),false);assert.deepEqual({...C.capture(raw,'old',true)},original);assert.deepEqual({...C.capture(a,'old',true)},original);assert.deepEqual({...C.capture(await V.ensureNamespace(raw,'old'),'old',true)},original)
});
test('missing live record with original data intact never silently reimports old save',async()=>{
 const raw=storage(original),a=await V.ensureNamespace(raw,'old');a.setItem(C.ROOT,target[C.ROOT]);await a.flush();
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('ts-cloud-vault1',2);q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 await new Promise((resolve,reject)=>{const t=db.transaction('live68','readwrite');t.objectStore('live68').delete('active');t.oncomplete=resolve;t.onerror=()=>reject(t.error)});db.close();
 await assert.rejects(V.ensureNamespace(raw,'old'),/欠損/);assert.equal(raw.getItem(C.ROOT),original[C.ROOT]);
});
test('two independent browser storage areas keep distinct saves, including original copies',async()=>{
 const a=storage(original),b=storage(target),first=indexedDB,aa=await V.ensureNamespace(a,'old');reset();const second=indexedDB,bb=await V.ensureNamespace(b,'old');
 assert.notEqual(aa.id,bb.id);assert.equal(aa.getItem(C.ROOT),original[C.ROOT]);assert.equal(bb.getItem(C.ROOT),target[C.ROOT]);
 global.indexedDB=first;const j=await V.journal(aa,'old','old',target,null,C.canonical(original));await V.finish(aa,j.id,j.record,()=> 'old');
 assert.equal(a.getItem(C.ROOT),original[C.ROOT]);assert.equal(b.getItem(C.ROOT),target[C.ROOT]);assert.equal(aa.getItem(C.ROOT),target[C.ROOT]);global.indexedDB=second;assert.equal((await V.readNamespace(b)).getItem(C.ROOT),target[C.ROOT]);
});

const forgetBoots=reset;
test('only a genuinely new protected namespace may initialize once; deletion never resets cash',async()=>{
 forgetBoots();const raw=storage({}),active=await V.ensureNamespace(raw,'old');assert.equal(await V.preparePlay(active),true);
 await assert.rejects(V.preparePlay(active),/欠損/);C.applyMap(active,original,'old',true);assert.equal(await V.preparePlay(active),false);
 active.removeItem(C.ROOT);const before=C.capture(active,'old',true);await assert.rejects(V.preparePlay(active),/欠損/);assert.equal(active.getItem(C.ROOT),null);assert.deepEqual(C.capture(active,'old',true),before);await active.flush();
});
test('existing initial backup with deleted primary key or world never initializes',async()=>{
 forgetBoots();for(const k of [C.ROOT,C.ROOT+'-world']){reset();const raw=storage(original),active=await V.ensureNamespace(raw,'old');active.removeItem(k);await assert.rejects(V.preparePlay(active),/欠損/);assert.equal(active.getItem(k),null);assert.equal(raw.getItem(k),original[k]);await active.flush();}
});
test('missing all protected game keys after first initialization never launches fresh data',async()=>{
 forgetBoots();const raw=storage(original),active=await V.ensureNamespace(raw,'old');assert.equal(await V.preparePlay(active),false);
 for(const k of Object.keys(original))active.removeItem(k);
 await assert.rejects(V.preparePlay(active),/欠損/);assert.equal(C.capture(active,'old',true)[C.ROOT],undefined);await active.flush();
});
test('legacy fork: exact local source and UID, explicit journal preserves both originals and current ranking',async()=>{
 forgetBoots();const raw=storage(original),active=await V.ensureNamespace(raw,'old'),oldMap=C.capture(raw,'old',true);
 // legacy browser advances cash while protected copy independently advances.
 const d=JSON.parse(raw.getItem(C.ROOT));d.wallet110.cash=7654321;raw.setItem(C.ROOT,JSON.stringify(d));
 const m=C.capture(raw,'old',true),newRank=JSON.stringify(rank(200));active.setItem('ts-rank-spark02-old',newRank);active.setItem(C.ROOT,target[C.ROOT]);const before=C.capture(active,'old',true);
 await assert.rejects(V.verifyLegacy(raw,active,'other',m),/本人UID/);
 await assert.rejects(V.verifyLegacy(raw,active,'old',oldMap),/原本/);
 const chosen=await V.verifyLegacy(raw,active,'old',m);assert.equal(chosen[C.ROOT],m[C.ROOT]);assert.equal(chosen['ts-rank-spark02-old'],newRank);
 // a preview/cancel makes no writes
 assert.deepEqual(C.capture(active,'old',true),before);
 const j=await V.legacyJournal(raw,active,'old',m,()=> 'old',C.canonical(before));await V.finish(active,j.id,j.record,()=> 'old');
 assert.equal(active.getItem(C.ROOT),m[C.ROOT]);assert.equal(raw.getItem(C.ROOT),m[C.ROOT]);assert.equal(active.getItem('ts-rank-spark02-old'),newRank);assert.equal(JSON.parse((await V.get(j.id)).body).before[C.ROOT],before[C.ROOT]);
});
test('legacy fork deletion of known optional data is explicitly journaled; unknown or other UID not removed',async()=>{
 forgetBoots();const raw=storage(original),active=await V.ensureNamespace(raw,'old');active.setItem(C.REP,'horse1');active.setItem(C.REP_ACTION,JSON.stringify({state:'set',horse:'horse1'}));
 const m=C.capture(raw,'old',true),before=C.capture(active,'old',true),j=await V.legacyJournal(raw,active,'old',m,()=> 'old',C.canonical(before));
 assert.ok(j.record.remove.includes(C.REP));assert.ok(j.record.remove.includes(C.REP_ACTION));await V.finish(active,j.id,j.record,()=> 'old');assert.equal(active.getItem(C.REP),null);assert.equal(JSON.parse((await V.get(j.id)).body).before[C.REP],'horse1');
});
test('real legacy file UI: cancel retains current and legacy; confirmed exact source changes only chosen protected game data',async()=>{
 forgetBoots();const vm=require('node:vm'),fs=require('node:fs'),raw=storage(original),active=await V.ensureNamespace(raw,'old');
 const d=JSON.parse(raw.getItem(C.ROOT));d.wallet110.cash=453210;raw.setItem(C.ROOT,JSON.stringify(d));const keys=C.capture(raw,null,true),manifest=C.fullManifest(keys,null),file={format:'ts-full-backup2',uid:null,sourceId:null,keys,manifest,digest:await C.sha(JSON.stringify({uid:null,manifest,keys:JSON.parse(C.canonical(keys)).keys}))},source=JSON.stringify(file);
 const nodes=new Map(),node=()=>({textContent:'',style:{},classList:{toggle(){}},children:[],append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x}}),$=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
 const f={auth:{currentUser:{uid:'old',isAnonymous:false,email:'mock@example.invalid'}}};let approve=false,confirms=0;
 const ctx={TSCloudCore:C,TSCloudVault:V,TSCloudFirebase:{connect:async()=>f,mainUid:()=> 'old'},document:{getElementById:$,querySelectorAll:()=>[...nodes.values()],createElement:node},localStorage:raw,navigator:{locks:{request:(_n,_o,fn)=>fn({})}},addEventListener(){},confirm:()=>{confirms++;return approve},setTimeout,clearTimeout,Date,console,Blob,URL};ctx.window=ctx;
 vm.runInNewContext(fs.readFileSync(require.resolve('../ui.js'),'utf8'),ctx);await new Promise(setImmediate);$('file').files=[{size:source.length,text:async()=>source}];const before=C.capture(active,'old',true);
 await $('restoreFile').onclick();assert.equal(confirms,1);assert.deepEqual(C.capture(active,'old',true),before);assert.equal(raw.getItem(C.ROOT),keys[C.ROOT]);
 approve=true;await $('restoreFile').onclick();assert.equal(confirms,2);assert.match($('status').textContent,/旧版原本を復元しました/);const restored=await V.readNamespace(raw);assert.equal(restored.getItem(C.ROOT),keys[C.ROOT]);assert.equal(raw.getItem(C.ROOT),keys[C.ROOT]);assert.equal(restored.getItem('ts-rank-spark02-old'),before['ts-rank-spark02-old']);
});
test('new isolated empty namespace refuses initialization if old tab gained progress before first launch',async()=>{
 forgetBoots();const raw=storage({}),active=await V.ensureNamespace(raw,'old');C.applyMap(raw,original,'old',true);await assert.rejects(V.preparePlay(active,raw),/未移行/);assert.equal(active.getItem(C.ROOT),null);assert.equal(raw.getItem(C.ROOT),original[C.ROOT]);
});

test('v67 active namespace migrates its current progress, original and old protected namespace unchanged',async()=>{
 const raw=storage(original),id=await V.add('local',{uid:'old',keys:original,meta:null}),old=C.namespace(raw,id,true);
 for(const [k,v] of Object.entries(target))old.setItem(k,v);old.setItem(C.INITIAL,id);old.setItem(C.BOOT,'started');raw.setItem(C.ACTIVE,id);
 const active=await V.ensureNamespace(raw,'old');assert.deepEqual({...C.capture(active,'old',true)},target);
 assert.deepEqual({...C.capture(raw,'old',true)},original);assert.deepEqual({...C.capture(old,'old',true)},target);assert.equal((await V.get(id)).kind,'local');
 active.setItem(C.ROOT,original[C.ROOT]);await active.flush();assert.equal(old.getItem(C.ROOT),target[C.ROOT]);assert.equal(raw.getItem(C.ROOT),original[C.ROOT]);assert.equal((await V.readNamespace(raw)).getItem(C.ROOT),original[C.ROOT]);
});
test('incomplete identical v67 staging migration is recoverable without deleting raw keys',async()=>{
 const raw=storage(original),id=await V.add('local',{uid:'old',keys:original,meta:null}),old=C.namespace(raw,id,true);old.setItem(C.ROOT,original[C.ROOT]);raw.fail('ts-cloud-idb68');
 const active=await V.ensureNamespace(raw,'old');assert.deepEqual({...C.capture(active,'old',true)},original);assert.equal(old.getItem(C.ROOT),original[C.ROOT]);assert.equal(raw.getItem(C.ACTIVE),null);
});
test('divergent incomplete v67 staging is refused and both original copies remain',async()=>{
 const raw=storage(original),id=await V.add('local',{uid:'old',keys:original,meta:null}),old=C.namespace(raw,id,true);old.setItem(C.ROOT,target[C.ROOT]);await assert.rejects(V.ensureNamespace(raw,'old'),/未確定/);assert.equal(raw.getItem(C.ROOT),original[C.ROOT]);assert.equal(old.getItem(C.ROOT),target[C.ROOT]);
});
test('IDB CAS rejects stale mirror and emergency export includes unsaved session plus durable save',async()=>{
 const raw=storage(original),a=await V.ensureNamespace(raw,'old'),b=await V.ensureNamespace(raw,'old');a.setItem(C.ROOT,target[C.ROOT]);a.setItem(C.ROOT+'-world',target[C.ROOT+'-world']);await a.flush();
 b.setItem(C.ROOT,JSON.stringify({...JSON.parse(original[C.ROOT]),wallet110:{...JSON.parse(original[C.ROOT]).wallet110,cash:999}}));await assert.rejects(b.flush(),/別画面/);assert.throws(()=>b.setItem(C.ROOT,original[C.ROOT]),/別画面/);
 const e=await V.emergency(raw,b);assert.equal(e.legacy[C.ROOT],original[C.ROOT]);assert.equal(e.indexedDB.values[C.ROOT],target[C.ROOT]);assert.equal(e.indexedDB.values[C.ROOT+'-world'],target[C.ROOT+'-world']);assert.equal(JSON.parse(e.session[C.ROOT]).wallet110.cash,999);
});
test('failed IDB write retains whole previously committed map and pending journal recovery',async()=>{
 const raw=storage(original),a=await V.ensureNamespace(raw,'old'),j=await V.journal(a,'old','old',target,null,C.canonical(original));const put=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(){throw Error('quota')};try{await assert.rejects(V.finish(a,j.id,j.record,()=> 'old'),/quota/)}finally{IDBObjectStore.prototype.put=put}
 const prior=await V.readNamespace(raw);assert.equal(prior.getItem(C.ROOT),original[C.ROOT]);assert.equal(prior.getItem(C.ROOT+'-world'),original[C.ROOT+'-world']);assert.equal(prior.getItem(C.JOURNAL),j.id);
 const reopened=await V.ensureNamespace(raw,'old');assert.equal(await V.recovery(reopened,()=> 'old'),'rollback');assert.deepEqual({...C.capture(reopened,'old',true)},original);
});
