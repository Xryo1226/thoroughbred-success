'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),C=require('../core.js'),{storage,progress}=require('./fixtures.cjs');
const script=fs.readFileSync(require.resolve('../runtime.js'),'utf8');
async function harness(){
 const m=progress('uidA'),d=JSON.parse(m[C.ROOT]);d.s.practice=false;m[C.ROOT]=JSON.stringify(d);delete m[C.ROOT+'-practice105'];const s=storage(m),oldMeta=C.metaRaw('uidA',1,'a'.repeat(64));s.setItem(C.META,oldMeta);s.setItem('ts-cloud-initialBackup1','initial');
 const handlers={},timers=[],f={auth:{currentUser:{uid:'uidA',isAnonymous:false}}};let settle,started,writeArgs;
 const startedPromise=new Promise(r=>started=r);
 const F={connect:async()=>f,mainUid:x=>x.auth.currentUser?.uid||null,revision:async()=>1,write:async(...args)=>{writeArgs=args;started();return new Promise(r=>settle=r)}};
 const node=()=>({style:{},append(){},replaceChildren(){},remove(){}});
 const ctx={TSCloudCore:{...C,sha:async()=> 'b'.repeat(64)},TSCloudVault:{apiVersion:5,ensureNamespace:async()=>s,preparePlay:async()=>false,legacyChanged:async()=>false},TSCloudFirebase:F,localStorage:s,navigator:{locks:{request:async(_n,_o,cb)=>cb({})}},document:{hidden:false,body:node(),createElement:node,createTextNode:node,getElementById:()=>null,addEventListener:(n,fn)=>handlers[n]=fn},addEventListener:(n,fn)=>handlers[n]=fn,location:{assign(){},reload(){}},setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout(){},setInterval:fn=>{timers.push(fn);return timers.length},clearInterval(){},Date,console};
 vm.runInNewContext(script,ctx);ctx.TSCloudRuntime.boot({textContent:''});await new Promise(setImmediate);ctx.TSCloudRuntime.start(()=>true);handlers.focus();await startedPromise;
 return {s,f,ctx,handlers,oldMeta,guard:writeArgs[3].guard,complete:async()=>{settle({revision:2,payload:writeArgs[2]});await new Promise(setImmediate)}};
}
test('deferred old A sync cannot clobber B revision seven (metadata changed)',async()=>{const h=await harness(),b=C.metaRaw('uidB',7,'c'.repeat(64));h.s.setItem(C.META,b);h.f.auth.currentUser={uid:'uidB',isAnonymous:false};assert.equal(h.guard(),false);await h.complete();assert.equal(h.s.getItem(C.META),b)});
test('deferred old sync cannot update metadata after journal starts',async()=>{const h=await harness();h.s.setItem(C.JOURNAL,'migration');h.handlers.storage({key:C.JOURNAL,newValue:'migration'});assert.equal(h.guard(),false);await h.complete();assert.equal(h.s.getItem(C.META),h.oldMeta)});
test('pagehide invalidates in-flight sync',async()=>{const h=await harness();h.handlers.pagehide();assert.equal(h.guard(),false);await h.complete();assert.equal(h.s.getItem(C.META),h.oldMeta)});
test('navigation to save management invalidates in-flight sync',async()=>{const h=await harness();h.ctx.TSCloudRuntime.open();assert.equal(h.guard(),false);await h.complete();assert.equal(h.s.getItem(C.META),h.oldMeta)});
test('same unchanged account advances metadata after confirmed write',async()=>{const h=await harness();assert.equal(h.guard(),true);await h.complete();assert.equal(C.meta(h.s).revision,2)});
test('generation defeats A → B → A metadata ABA',async()=>{const h=await harness();h.handlers.storage({key:C.META,newValue:'changed'});h.handlers.storage({key:C.META,newValue:h.oldMeta});assert.equal(h.guard(),false);await h.complete();assert.equal(h.s.getItem(C.META),h.oldMeta)});
