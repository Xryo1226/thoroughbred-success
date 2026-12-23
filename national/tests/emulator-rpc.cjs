'use strict';
// Explicitly demo/localhost only, never the production project.
const assert=require('node:assert/strict'),A=require('../server/authority.cjs'),S=require('../spark2-core.js');
const PROJECT='demo-ts67',NS=PROJECT+'-default-rtdb',AUTH='http://127.0.0.1:9099',DB='http://127.0.0.1:9000',FN='http://127.0.0.1:5001/'+PROJECT+'/asia-northeast1/tsRank67';
assert.equal(process.env.GCLOUD_PROJECT||process.env.GOOGLE_CLOUD_PROJECT,PROJECT);
const {initializeApp,getApps}=require('firebase-admin/app'),{getDatabase}=require('firebase-admin/database');
assert.match(process.env.FIREBASE_DATABASE_EMULATOR_HOST||'',/^127\.0\.0\.1:9000$/);
assert.match(process.env.FIREBASE_AUTH_EMULATOR_HOST||'',/^127\.0\.0\.1:9099$/);
// The Functions emulator runtime uses a Unix socket unavailable in some test environments.
const local=process.argv.includes('--local-handler');
let server;
if(local){
 process.env.FIREBASE_CONFIG=JSON.stringify({projectId:PROJECT,databaseURL:'https://'+NS+'.firebaseio.com'});
 const express=require('express'),app=express();app.use(express.json());app.post('/'+PROJECT+'/asia-northeast1/tsRank67',require('../server/index.cjs').tsRank67);
 server=app.listen(5001,'127.0.0.1');
}
let db=getDatabase(local?getApps()[0]:initializeApp({projectId:PROJECT,databaseURL:'https://'+NS+'.firebaseio.com'}));
const snap=i=>({name:'Horse'+i,stats:Array(6).fill(80),dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}});
const source=Array.from({length:3},(_,i)=>({id:'testC3_'+i,class:'C3',snapshot:snap(i)}));
async function newUser(){const r=await fetch(AUTH+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({returnSecureToken:true})}),v=await r.json();assert.equal(r.status,200,JSON.stringify(v));return {uid:v.localId,token:v.idToken}}
async function rpc(u,op,extra={},wanted=200){const r=await fetch(FN,{method:'POST',headers:{'Content-Type':'application/json',...(u?{Authorization:'Bearer '+u.token}:{})},body:JSON.stringify({data:{op,protocol:5,generation:7,trainerName:'Trainer',source,legacyProgress:false,...extra}})}),v=await r.json();assert.equal(r.status,wanted,JSON.stringify(v));return v.result}
async function client(u,path,method='GET',value){const url=new URL(DB+'/'+path+'.json');url.searchParams.set('ns',NS);if(u)url.searchParams.set('auth',u.token);return fetch(url,{method,...(value!==undefined?{headers:{'Content-Type':'application/json'},body:JSON.stringify(value)}:{})})}
(async()=>{const [u,v,w]=await Promise.all([newUser(),newUser(),newUser()]);await db.ref().set({tsRankAuthority67:{enabled:true,generation:7,cutoverAt:Date.now()-600000}});
assert.equal((await client(u,'tsCloudSave1/'+u.uid+'/anonymousTransferCheck')).status,200);
assert.notEqual((await client(v,'tsCloudSave1/'+u.uid+'/anonymousTransferCheck')).status,200);
await rpc(null,'State',{},401);let first=await rpc(u,'State');assert.equal(first.result.trainer.runs,0);assert.equal(first.result.horses.length,3);assert.notEqual((await client(u,'tsCloudSave1/'+u.uid+'/anonymousTransferCheck')).status,200);assert.equal((await client(v,'tsCloudSave1/'+v.uid+'/anonymousTransferCheck')).status,200);
await rpc(v,'State');await rpc(u,'State',{generation:8},400);
await db.ref('tsRankSpark02/trainerRanks/'+w.uid).set({name:'Existing',runs:4,wins:1,tp:25});await rpc(w,'State',{},400);assert.equal((await db.ref(A.LEDGER+'/accounts/'+w.uid).get()).val(),null);
const start=Date.now()-120000,r=S.parse(S.id('ordinary','C3',start,'芝')),roomPath=S.path(r).replace(S.PREFIX,A.ROOMS);
const slots=Object.fromEntries(source.map((h,i)=>[i,{horseId:h.id,cp:50,rp:1000,style:'先行',jockey:0,snapshot:JSON.stringify(h.snapshot)}]));
// Set up a completed isolated race via Admin, exactly the shape produced by the join service.
await db.ref(roomPath).set({players:{[u.uid]:{joinedAt:start+1000,trainerName:'Trainer',slots},[v.uid]:{joinedAt:start+1000,trainerName:'Trainer',slots}},close:{at:start+1500}});
const lock={id:r.id,kind:r.kind,class:'C3_t',end:r.end,releaseAt:start+720000};await db.ref(A.ROOMS+'/active').set({[u.uid]:lock,[v.uid]:lock});
const settled=await Promise.all([rpc(u,'Race',{choice:{raceId:r.id}}),rpc(u,'Race',{choice:{raceId:r.id}}),rpc(v,'Race',{choice:{raceId:r.id}})]);assert.ok(settled.every(x=>x.result.status==='finished'));
let ledger=(await db.ref(A.LEDGER).get()).val();assert.equal(ledger.accounts[u.uid].trainer.runs,3);assert.equal(ledger.accounts[v.uid].trainer.runs,3);assert.equal(Object.keys(ledger.accounts[u.uid].receipts).length,1);assert.equal(Object.keys(ledger.horseRanks).length,6);
assert.notEqual((await client(u,'tsRankSpark02/trainerRanks/'+u.uid,'PUT',{name:'bad',tp:0,runs:0,wins:0})).status,200);assert.notEqual((await client(u,A.LEDGER+'/accounts/'+u.uid,'PUT',A.blank())).status,200);
const q=new URL(DB+'/'+A.LEDGER+'/horseRanks.json');q.searchParams.set('ns',NS);q.searchParams.set('auth',u.token);q.searchParams.set('orderBy',JSON.stringify('ownerUid'));q.searchParams.set('equalTo',JSON.stringify(u.uid));q.searchParams.set('limitToFirst','1');const query=await fetch(q);assert.equal(query.status,200);assert.equal(Object.keys(await query.json()).length,1);assert.notEqual((await client(u,A.LEDGER)).status,200);
console.log('PASS: real Auth + callable + Admin RTDB; generation, duplicate settlement, existing rank, owner checks, legacy write rejection.');await db.app.delete();if(server)server.close();process.exit(0)
})().catch(async e=>{console.error(e);await db.app.delete().catch(()=>{});if(server)server.close();process.exit(1)});
