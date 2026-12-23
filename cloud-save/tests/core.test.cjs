'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../core.js'),{merge}=require('../merge-rules.cjs'),{fresh,progress,storage,rank}=require('./fixtures.cjs');
const source=progress();
const change=(k,fn)=>{const m={...source},v=JSON.parse(m[k]);fn(v);m[k]=JSON.stringify(v);return m};
test('capture exact bytes, exclude credentials and other UID rankings',()=>{const s=storage({...source,'ts-rank-spark02-uidB':'keep','firebase:authUser:abc':'secret',other:'keep'});assert.deepEqual({...C.capture(s,'uidA')},source);assert.equal(C.capture(s,'uidA',true)['ts-rank-spark02-uidB'],'keep');assert.equal(C.capture(s,'uidA',true)['firebase:authUser:abc'],undefined)});
test('v2 round trip and explicit manifest',()=>{const p=C.payload(source,'uidA');assert.deepEqual({...C.parse(p,'uidA')},source);assert.equal(C.summary(source).cash,1234567);const d=JSON.parse(p);assert.equal(d.schema,2);assert.ok(d.absent.includes(C.ROOT+'-audio'));delete d.keys[C.ROOT+'-daily105'];assert.throws(()=>C.parse(JSON.stringify(d),'uidA'),/完全性/)});
for(const [name,k,fn] of [
 ['missing wallet',C.ROOT,d=>delete d.wallet110],
 ['negative cash',C.ROOT,d=>d.wallet110.cash=-1],
 ['missing cash',C.ROOT,d=>delete d.wallet110.cash],
 ['missing inventory',C.ROOT,d=>delete d.wallet110.items.ticket],
 ['missing event data',C.ROOT,d=>delete d.wallet110.event47],
 ['bad event matrix',C.ROOT,d=>d.wallet110.event47.clears=[null]],
 ['null archive horse',C.ROOT,d=>d.archive=[null]],
 ['empty player stats',C.ROOT,d=>d.s.stats=[]],
 ['empty xp',C.ROOT,d=>d.s.xp=[]],
 ['invalid history element',C.ROOT,d=>d.s.history=[null]],
 ['null NPC',C.ROOT+'-world',d=>d.horses=[null]],
 ['empty NPC list',C.ROOT+'-world',d=>d.horses=[]],
 ['missing world news',C.ROOT+'-world',d=>delete d.news],
 ['invalid gallery',C.ROOT+'-collection104',d=>d.s=null],
 ['invalid practice state',C.ROOT+'-practice105',d=>d.world.horses=[null]],
 ['invalid rating', 'ts-rank-spark02-uidA',d=>d.trainer=null],
 ])test('rejects '+name,()=>assert.throws(()=>C.payload(change(k,fn),'uidA'),/不正|欠損/));
test('reject null rating root, wrong UID, old draft schema, unknown keys and size',()=>{assert.throws(()=>C.payload({...source,'ts-rank-spark02-uidA':'null'},'uidA'));assert.throws(()=>C.parse(C.payload(source,'uidA'),'uidB'));assert.throws(()=>C.parse(C.canonical(source),'uidA'));assert.throws(()=>C.payload({...source,[C.ROOT+'-extra']:'unknown'},'uidA'));assert.throws(()=>C.parse('x'.repeat(C.MAX+1),'uidA'))});
test('same UID missing optional progress rejected even with complete absence manifest',()=>{const m={...source};delete m[C.ROOT+'-collection104'];const parsed=C.parse(C.payload(m,'uidA'),'uidA');assert.throws(()=>C.restorePlan(source,parsed,'uidA','uidA'),/既存項目/);const s=storage(source);C.applyMap(s,parsed,'uidA');assert.equal(s.getItem(C.ROOT+'-collection104'),source[C.ROOT+'-collection104'])});
test('cross account preserve other UID rank and unrelated keys; explicit plan only',()=>{const before={...source,'ts-rank-spark02-uidB':JSON.stringify(rank(9))},target=fresh();assert.throws(()=>C.restorePlan(before,target,'uidA','uidB'));target['ts-rank-spark02-uidB']=before['ts-rank-spark02-uidB'];const p=C.restorePlan(before,target,'uidA','uidB'),s=storage({...before,other:'keep'});C.applyMap(s,p.desired,'uidB',false,p.remove);assert.equal(s.getItem('ts-rank-spark02-uidA'),source['ts-rank-spark02-uidA']);assert.equal(s.getItem('other'),'keep')});
test('stale revision cannot overwrite; current and previous independently validated',()=>{const p=C.payload(source,'uidA'),old=C.nextHead(null,0,p,100);assert.equal(C.nextHead(old,0,p,200),undefined);const n=C.nextHead(old,1,p,200);assert.deepEqual(C.readHead(n,'uidA'),n);n.previous.payload='broken';const h=C.readHead(n,'uidA');assert.equal(h.payload,p);assert.equal(h.previous,null);assert.equal(h.previousInvalid,true);assert.equal(h.previousRaw.payload,'broken');assert.throws(()=>C.readHead({...n,payload:'bad'},'uidA'))});
test('new name alone is not progress, wallet, gallery, event and rank are',()=>{assert.equal(C.meaningful({...fresh(),'ts-trainer-name26':'新規'}),false);assert.equal(C.meaningful(fresh(101)),true);assert.equal(C.meaningful({...fresh(),[C.ROOT+'-collection104']:source[C.ROOT+'-collection104']}),true);assert.equal(C.meaningful({...fresh(),'ts-rank-spark02-uidA':JSON.stringify(rank())}),true);const m=fresh(),d=JSON.parse(m[C.ROOT]);d.wallet110.event47.materials[0]=1;m[C.ROOT]=JSON.stringify(d);assert.equal(C.meaningful(m),true)});
test('recovery direction rejects mismatch and unverified UID',()=>{assert.equal(C.recoveryDirection({fromUid:'old',toUid:'new'},'old'),'rollback');assert.equal(C.recoveryDirection({fromUid:'old',toUid:'new'},'new'),'finish');assert.throws(()=>C.recoveryDirection({fromUid:'old',toUid:'old'},'other'));assert.throws(()=>C.recoveryDirection({fromUid:null,toUid:null},undefined))});
test('rules merge preserves old rules',()=>{const old={rules:{'.read':false,'.write':false,profiles26:{test:1},national:{x:2}}};const n=merge(old);assert.deepEqual(n.rules.profiles26,old.rules.profiles26);assert.deepEqual(n.rules.national,old.rules.national);assert.throws(()=>merge(n))});
test('sync meta invalid is disabled',()=>{const s=storage();C.setMeta(s,C.metaRaw('uidA',1,'a'.repeat(64)));assert.equal(C.meta(s).revision,1);s.setItem(C.META,'oops');assert.equal(C.meta(s),null)});
test('unbound initial restore requires exact verified original local vault record',()=>{const keys=fresh(5678),d={uid:null,sourceId:'initial',keys},e={id:'initial',kind:'local',at:'2026-12-23',body:JSON.stringify({uid:null,keys})};assert.deepEqual({...C.unboundInitial(d,e,'initial',[],'uidA')},keys);assert.throws(()=>C.unboundInitial(d,null,'initial',[],'uidA'));assert.throws(()=>C.unboundInitial({...d,keys:fresh(666)},e,'initial',[],'uidA'));assert.throws(()=>C.unboundInitial(d,e,'initial',[{kind:'journal',at:'2026-12-24',body:JSON.stringify({fromUid:'uidA',toUid:'uidB'})}],'uidA'))});
test('unbound initial restore never transfers foreign-rank UID',()=>{const keys={...fresh(),'ts-rank-spark02-uidB':JSON.stringify(rank())},d={uid:null,sourceId:'initial',keys},e={id:'initial',kind:'local',at:'2026-12-23',body:JSON.stringify({uid:null,keys})};assert.throws(()=>C.unboundInitial(d,e,'initial',[],'uidA'),/別UID/)});
test('full backup manifest and digest detect file corruption',async()=>{const keys=source,uid='uidA',manifest=C.fullManifest(keys,uid),d={format:'ts-full-backup2',uid,keys,manifest,digest:await C.sha(JSON.stringify({uid,manifest,keys:JSON.parse(C.canonical(keys)).keys}))};assert.deepEqual({...await C.verifyFull(d)},keys);const damaged={...d,keys:{...keys}};delete damaged.keys[C.ROOT+'-collection104'];await assert.rejects(C.verifyFull(damaged),/完全性/);await assert.rejects(C.verifyFull({...d,digest:'bad'}),/完全性/)});
