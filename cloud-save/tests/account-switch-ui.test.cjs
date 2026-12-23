'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),C=require('../core.js'),F=require('./fixtures.cjs');
const script=fs.readFileSync(require.resolve('../ui.js'),'utf8');
function node(){return {textContent:'',style:{},hidden:false,disabled:false,value:'',children:[],classList:{toggle(){}},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},click(){return this.onclick?.()}}}
async function harness(accept){
 const A={...F.fresh(1234567),'ts-trainer-name26':'ホーム画面','ts-rank-spark02-uidA':JSON.stringify(F.rank(10))},B={...F.fresh(7654321),'ts-trainer-name26':'LINE','ts-rank-spark02-uidB':JSON.stringify(F.rank(20))};
 const home=F.storage(A),line=F.storage(B),nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)},records=[];let mainAuthChanges=0,confirmations=0;
 const AHead={revision:4,payload:C.payload(A,'uidA'),updatedAt:100},BHead={revision:7,payload:C.payload(B,'uidB'),updatedAt:100};
 const user=uid=>({uid,isAnonymous:false,email:uid+'@example.invalid'});
 const main={auth:{currentUser:user('uidA')}},bridge={auth:{currentUser:null}};
 for(const api of [main,bridge])api.b={signInWithEmailAndPassword:async(auth)=>{if(api===main)mainAuthChanges++;auth.currentUser=user('uidB');return {user:auth.currentUser}},signOut:async auth=>{auth.currentUser=null}};
 const FApi={connect:async name=>name?bridge:main,mainUid:f=>f.auth.currentUser?.uid||null,head:async f=>f.auth.currentUser.uid==='uidA'?AHead:BHead};
 const V={list:async()=>[],journal:async(s,fromUid,toUid,target,nextMeta,expected)=>{const before=C.capture(s,fromUid,true);assert.equal(C.canonical(before),expected);const plan=C.restorePlan(before,target,fromUid,toUid,{explicitDeletes:C.explicitDeletes(before,target)});const record={before,fromUid,toUid,target:plan.desired,remove:plan.remove,nextMeta};records.push(record);return{id:'j',record}},finish:(s,id,r,actual)=>{assert.equal(actual(),r.toUid);C.applyMap(s,r.target,r.toUid,false,r.remove);C.setMeta(s,r.nextMeta)}};
 vm.runInNewContext(script,{TSCloudCore:C,TSCloudFirebase:FApi,TSCloudVault:V,document:{getElementById:$,querySelectorAll:()=>[...nodes.values()],createElement:node},localStorage:home,navigator:{locks:{request:(_n,_o,fn)=>fn({})}},addEventListener(){},confirm:()=>{confirmations++;return accept},setTimeout,clearTimeout,Date,console,Blob,URL});await new Promise(setImmediate);$('email').value='uidB@example.invalid';$('pass').value='test-password';await $('login').click();
 return {home,line,A,B,records,mainAuthChanges,confirmations,main,AHead,BHead};
}
test('separate storage areas: cancel destination login keeps both byte-exact and no auth change',async()=>{const h=await harness(false);assert.equal(h.confirmations,1);assert.equal(h.mainAuthChanges,0);assert.equal(h.records.length,0);assert.deepEqual({...C.capture(h.home,'uidA',true)},h.A);assert.deepEqual({...C.capture(h.line,'uidB',true)},h.B);assert.equal(h.main.auth.currentUser.uid,'uidA');});
test('separate storage areas: confirmed selection restores B only in chosen area, preserves A journal and other rank',async()=>{const h=await harness(true);assert.equal(h.mainAuthChanges,1);assert.equal(h.records.length,1);assert.deepEqual({...h.records[0].before},h.A);assert.deepEqual({...C.capture(h.home,'uidB')},h.B);assert.equal(h.home.getItem('ts-rank-spark02-uidA'),h.A['ts-rank-spark02-uidA']);assert.deepEqual({...C.capture(h.line,'uidB',true)},h.B);assert.equal(C.meta(h.home).uid,'uidB');});
