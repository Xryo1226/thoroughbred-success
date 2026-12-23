'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../core.js'),F=require('./fixtures.cjs');
const uid='uidA',R=C.ROOT;
function change(map,key,fn){const out={...map},d=JSON.parse(out[key]);fn(d);out[key]=JSON.stringify(d);return out}
function reject(map){assert.throws(()=>C.payload(map,uid),/不正|欠損|一致/)}
test('representation removal only follows confirmed explicit record and keeps other data',()=>{const before={...F.fresh(),'ts-representative41':'horse1'},s=F.storage(before);C.setRepresentative(s,null);const target=C.capture(s,uid);assert.deepEqual(C.explicitDeletes(before,target),[C.REP]);const plan=C.restorePlan(before,target,uid,uid,{explicitDeletes:C.explicitDeletes(before,target)});assert.deepEqual(plan.remove,[C.REP]);assert.equal(C.parse(C.payload(target,uid),uid)[C.REP_ACTION],JSON.stringify({state:'cleared',horse:'horse1'}));const dest=F.storage(before);C.applyMap(dest,plan.desired,uid,false,plan.remove);assert.equal(dest.getItem(C.REP),null);assert.equal(dest.getItem(R),before[R]);assert.equal(dest.getItem(R+'-world'),before[R+'-world']);});
test('plain missing representative cannot be auto-deleted, even explicit array without record',()=>{const b={...F.fresh(),[C.REP]:'horse1'},a=F.fresh();assert.throws(()=>C.restorePlan(b,a,uid,uid));assert.throws(()=>C.restorePlan(b,a,uid,uid,{explicitDeletes:[C.REP]}));});
test('arbitrary important/unknown deletes cannot be authorized',()=>{const b={...F.fresh(),[R+'-collection104']:'{}'},a=F.fresh();assert.throws(()=>C.restorePlan(b,a,uid,uid,{explicitDeletes:[R+'-collection104']}));assert.throws(()=>C.restorePlan(b,a,uid,uid,{explicitDeletes:[R+'-extra']}));});
test('stale clear record cannot clear a different representative',()=>{const b={...F.fresh(),[C.REP]:'horse2'},a={...F.fresh(),[C.REP_ACTION]:'{"state":"cleared","horse":"horse1"}'};assert.deepEqual(C.explicitDeletes(b,a),[]);assert.throws(()=>C.restorePlan(b,a,uid,uid,{explicitDeletes:[C.REP]}));});
test('setting a representative after clearing records new state; no deletion of game keys',()=>{const s=F.storage({...F.fresh(),[C.REP]:'horse1'});C.setRepresentative(s,null);C.setRepresentative(s,'horse2');const m=C.capture(s,uid);assert.equal(m[C.REP],'horse2');assert.deepEqual(JSON.parse(m[C.REP_ACTION]),{state:'set',horse:'horse2',replaced:['horse1']});assert.doesNotThrow(()=>C.payload(m,uid));});
test('inconsistent or forged representative action rejected',()=>{reject({...F.fresh(),[C.REP]:'horse1',[C.REP_ACTION]:'{"state":"cleared","horse":"horse1"}'});reject({...F.fresh(),[C.REP_ACTION]:'{"state":"set","horse":"horse1"}'});reject({...F.fresh(),[C.REP_ACTION]:'{"state":"cleared","horse":"<b>test</b>"}'});});
test('representative action rolls back if local write fails',()=>{const s=F.storage({...F.fresh(),[C.REP]:'horse1'});s.fail(C.REP_ACTION);assert.throws(()=>C.setRepresentative(s,null));assert.equal(s.getItem(C.REP),'horse1');});
test('old schema2 draft with complete prior manifest remains readable',()=>{let p=JSON.parse(C.payload(F.fresh(),uid));p.absent=p.absent.filter(k=>k!==C.REP_ACTION);assert.doesNotThrow(()=>C.parse(JSON.stringify(p),uid));p.absent=p.absent.filter(k=>k!==R+'-collection104');assert.throws(()=>C.parse(JSON.stringify(p),uid));});
for(const [name,key,fn] of [
 ['sex markup',R,d=>d.s.sex='<b>TEST_ONLY</b>'],
 ['unknown sex',R,d=>d.s.sex='other'],
 ['unknown surface',R,d=>d.s.surface='海'],
 ['unknown style',R,d=>d.s.style='飛行'],
 ['unknown growth',R,d=>d.s.growth='未知'],
 ['ability 900',R,d=>d.s.stats=Array(6).fill(900)],
 ['ability more than cap',R,d=>{d.s.stats[0]=120;d.s.caps[0]=119}],
 ['energy 201',R,d=>d.s.energy=201],
 ['energy beyond upgraded cap',R,d=>d.s.energy=101],
 ['invalid growth rate',R,d=>d.s.peakAge=99],
 ['mastery out of bounds',R,d=>d.s.mastery=11],
 ['NPC sex markup',R+'-world',d=>d.horses[0].sex='<b>test</b>'],
 ['NPC cap above 120',R+'-world',d=>d.horses[0].cap=900],
 ['NPC name markup',R+'-world',d=>d.horses[0].n='<i>test</i>'],
 ['world news markup',R+'-world',d=>d.news=[{date:'<b>test</b>',t:'test'}]],
 ['unknown nested markup',R,d=>d.s.unknownFuture={value:'<b>test</b>'}],
 ['history name markup',R,d=>d.s.history=[{age:2,w:21,n:'<b>test</b>',rank:1,nr:2,p:10}]],
 ['archive name markup',R,d=>d.archive[0].name='<b>test</b>'],
 ['archive enhancement exceeds 150',R,d=>d.archive[0].enhance47=[149,149,149,149,149,149]],
 ['gallery markup',R+'-collection104',d=>d.s.best=['<b>test</b>']],
 ['replay nested markup',R+'-practice105',d=>d.horse.comment='<b>test</b>'],
 ['rating CP >100','ts-rank-spark02-uidA',d=>d.ratings={horse:{class:'C3',cp:101,rp:1000,runs:1,wins:1,specialWins:0}}],
 ['rating RP >1m','ts-rank-spark02-uidA',d=>d.ratings={horse:{class:'C3',cp:100,rp:1000001,runs:1,wins:1,specialWins:0}}],
 ['rating wins above runs','ts-rank-spark02-uidA',d=>d.ratings={horse:{class:'C3',cp:100,rp:1000,runs:1,wins:2,specialWins:0}}],
])test('reject '+name,()=>{const bad=change(F.progress(),key,fn);reject(bad);const payload=JSON.parse(C.payload(F.progress(),uid));payload.keys=bad;assert.throws(()=>C.parse(JSON.stringify(payload),uid))});
test('ordinary valid limits: base 120, enhancement to 150, energy 200, aptitude/mastery 10',()=>{const m=change(F.progress(),R,d=>{d.s.stats=Array(6).fill(120);d.s.caps=Array(6).fill(120);d.s.energyUp21=20;d.s.energy=200;d.s.adapt=10;d.s.mastery=10;d.archive[0].stats=Array(6).fill(120);d.archive[0].enhance47=Array(6).fill(30)});assert.doesNotThrow(()=>C.payload(m,uid));});
test('markup in raw profile or attributes/encoded entities is quarantined, never written',()=>{reject({...F.fresh(),'ts-trainer-name26':'<b>test</b>'});reject({...F.fresh(),'ts-profile-style49':JSON.stringify({icon:'default',comment:'&lt;b&gt;test&lt;/b&gt;'})});reject({...F.fresh(),'ts-representative41':'horse" data-test="x'});});
test('valid real goal plan strings retained',()=>{const m=change(F.progress(),R,d=>d.s.goalPlan107={name:'皐月賞',age:3,steps:['弥生賞','皐月賞']});assert.doesNotThrow(()=>C.payload(m,uid));});

test('multiple deliberate changes before sync preserve explicit chain (A -> B -> clear A)',()=>{const b={...F.fresh(),[C.REP]:'horse1'},s=F.storage(b);C.setRepresentative(s,'horse2');C.setRepresentative(s,null);const a=C.capture(s,uid);assert.deepEqual(C.explicitDeletes(b,a),[C.REP]);assert.doesNotThrow(()=>C.payload(a,uid));assert.deepEqual(C.restorePlan(b,a,uid,uid,{explicitDeletes:C.explicitDeletes(b,a)}).remove,[C.REP]);});
test('trainer TP cannot exceed engine maximum 243 per completed race',()=>{const k='ts-rank-spark02-uidA',m=change(F.progress(),k,d=>{d.trainer.runs=1;d.trainer.tp=244});reject(m);reject(change(F.progress(),k,d=>d.trainer.tp=-1));assert.doesNotThrow(()=>C.payload(change(F.progress(),k,d=>{d.trainer.runs=1;d.trainer.tp=243}),uid));});
