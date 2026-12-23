'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),C=require('../core.js'),F=require('./fixtures.cjs');
const script=fs.readFileSync(require.resolve('../firebase.js'),'utf8'),uid='uidA';
function harness(raw){
 const ctx={TSCloudCore:C,setTimeout,clearTimeout,console};vm.runInNewContext(script,ctx);
 let current=raw,transactions=0;const snap=v=>({val:()=>v});
 const api={auth:{currentUser:{uid,isAnonymous:false}},db:{},c:{ref:(_db,path)=>path,onValue:(ref,next)=>{queueMicrotask(()=>next(snap(true)));return()=>{}},get:async()=>snap(structuredClone(current)),serverTimestamp:()=>200,runTransaction:async(ref,fn)=>{transactions++;const next=fn(structuredClone(current));if(next===undefined)return {committed:false,snapshot:snap(current)};current=next;return {committed:true,snapshot:snap(current)}}}};
 return {F:ctx.TSCloudFirebase,api,read:()=>current,transactions:()=>transactions};
}
test('actual cloud adapter CAS accepts a proven representative removal',async()=>{const before={...F.fresh(),[C.REP]:'horse1'},s=F.storage(before);C.setRepresentative(s,null);const target=C.capture(s,uid),p=C.payload(before,uid),h=harness({revision:1,payload:p,updatedAt:100});const next=await h.F.write(h.api,1,C.payload(target,uid));assert.equal(next.revision,2);assert.equal(C.parse(next.payload,uid)[C.REP],undefined);assert.equal(C.parse(next.previous.payload,uid)[C.REP],'horse1');});
test('actual cloud adapter refuses absent important key or representative without record without CAS mutation',async()=>{const before={...F.fresh(),[C.REP]:'horse1',[C.ROOT+'-collection104']:'{}'},p=C.payload(before,uid),h=harness({revision:1,payload:p,updatedAt:100});await assert.rejects(h.F.write(h.api,1,C.payload(F.fresh(),uid)));assert.equal(h.transactions(),0);assert.equal(h.read().payload,p);});
test('actual cloud adapter rejects stale expected revision for valid deletion',async()=>{const before={...F.fresh(),[C.REP]:'horse1'},s=F.storage(before);C.setRepresentative(s,null);const p=C.payload(before,uid),h=harness({revision:3,payload:p,updatedAt:100});await assert.rejects(h.F.write(h.api,1,C.payload(C.capture(s,uid),uid)),/更新/);assert.equal(h.read().payload,p);});
