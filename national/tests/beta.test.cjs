'use strict';
const test=require('node:test'),a=require('node:assert/strict'),{DB}=require('./fake-db.cjs');
const {betaService,PREFIX,digest}=require('../functions/beta-service.cjs'),{PREFIX:official}=require('../functions/rank-service.cjs'),{authority}=require('../functions/horse-proof.cjs'),{slot}=require('../functions/rank-core.cjs');
const code='test-invite-code-not-real',signingKey='beta-key-for-unit-tests-only-0123456789abcdef'.repeat(2);
async function setup(maxUsers=32){
 const db=new DB();let now=12000001;const config=db.collection(PREFIX+'Config').doc('main');
 const conf={enabled:true,expiresAt:now+48*3600000,maxUsers,memberCount:0,inviteHash:digest(code),signingKey};
 await config.set(conf);const b=betaService(db,{clock:()=>now}),dispatch=(i,op,data={})=>b.dispatch('u'+i,op,data),enroll=(i,secret=code)=>dispatch(i,'Enroll',{code:secret,trainerName:'調教師'+i});
 const read=async(c,id)=>(await db.collection(PREFIX+c).doc(id).get()).data();
 return {db,config,conf,dispatch,enroll,read,setNow:t=>now=t,now:()=>now,join:(i,hid='beta_u'+i+'_c3',extra={})=>dispatch(i,'Join',{horseId:hid,style:'先行',jockey:0,window:slot(now),...extra})}
}
test('closed invitation, seat cap, retry and no credential leakage',async()=>{
 const x=await setup(7);const s=await x.dispatch(0,'Status');a.equal(s.registered,false);a.equal(s.signingKey,undefined);a.equal(s.inviteHash,undefined);
 await a.rejects(x.dispatch(0,'State'),/招待/);await a.rejects(x.enroll(0,'incorrect-code-123456'),/違います/);
 await Promise.all(Array.from({length:7},(_,i)=>x.enroll(i)));a.equal((await x.read('Config','main')).memberCount,7);
 await x.enroll(0);a.equal((await x.read('Config','main')).memberCount,7);await a.rejects(x.enroll(7),/上限/);
 const state=await x.dispatch(0,'State');a.equal(state.horses.length,2);a.equal(state.horses[0].snapshot.name.startsWith('調教師0'),true);
 a.ok(state.special.some(r=>r.class==='C2'));a.equal((await x.db.collection(official+'Horses').get()).size,0);
});
test('real 7-player isolated beta starts and settles same replay, points and trainer name',async()=>{
 const x=await setup();for(let i=0;i<7;i++)await x.enroll(i);
 let race=await x.join(0,undefined,{trainerName:'偽名'});for(let i=1;i<7;i++)a.equal((await x.join(i)).id,race.id);
 await a.rejects(x.join(0,'beta_u0_c2'),/すでに/);
 x.setNow(race.closeAt+1);let run=await x.dispatch(0,'Race',{raceId:race.id}),peer=await x.dispatch(1,'Race',{raceId:race.id});
 a.equal(run.status,'running');a.equal(run.replay,peer.replay);a.equal(JSON.parse(run.replay).roster.length,7);
 x.setNow(run.finishAt+1);const end=await x.dispatch(0,'Race',{raceId:race.id});a.equal(end.status,'finished');a.equal(end.results.length,7);
 a.equal((await x.read('Trainers','u0')).name,'調教師0');a.equal((await x.db.collection(official+'Trainers').get()).size,0);
});
test('beta import is bounded, idempotent, verified only in beta, field injection rejected',async()=>{
 const x=await setup();await x.enroll(0);await x.enroll(1);
 const snapshot={name:'愛馬テスト',stats:[120,90,70,80,70,70],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:['末脚○'],combos:{}};
 await a.rejects(x.dispatch(0,'Import',{snapshot,requestId:'abc',rp:900000}),/不正/);
 await a.rejects(x.dispatch(0,'Import',{snapshot:{...snapshot,stats:[999,1,1,1,1,1]},requestId:'abc'}),/能力/);
 const one=await x.dispatch(0,'Import',{snapshot,requestId:'a'});a.deepEqual(await x.dispatch(0,'Import',{snapshot,requestId:'a'}),one);
 await a.rejects(x.dispatch(0,'Import',{snapshot:{...snapshot,name:'違う馬'},requestId:'a'}),/異なります/);
 await x.dispatch(0,'Import',{snapshot,requestId:'b'});await x.dispatch(0,'Import',{snapshot,requestId:'c'});await a.rejects(x.dispatch(0,'Import',{snapshot,requestId:'d'}),/最大3頭/);
 const h=await x.read('Horses',one.horseId);a.equal(h.rp,1000);a.equal(h.class,'C3');a.throws(()=>authority(signingKey).verify(h,one.horseId,'u0'),/正式/);
 await a.rejects(x.join(1,one.horseId),/認証済み/);a.equal((await x.join(0,one.horseId)).status,'open');
});
test('expired or disabled beta rejects access and does not reopen automatically',async()=>{
 const x=await setup();await x.enroll(0);x.setNow(x.conf.expiresAt);
 a.equal((await x.dispatch(0,'Status')).open,false);await a.rejects(x.dispatch(0,'State'),/期間外/);
 x.setNow(x.conf.expiresAt-1000);await x.config.set({...x.conf,enabled:false});await a.rejects(x.enroll(1),/期間外/);
});
test('C2 beta special is selected by RP and winner immediately promoted; no CPU',async()=>{
 const x=await setup();for(let i=0;i<7;i++)await x.enroll(i);
 const s=await x.dispatch(0,'State'),event=s.special.find(e=>e.class==='C2');a.ok(event);
 for(let i=0;i<7;i++)await x.join(i,'beta_u'+i+'_c2',{specialId:event.id});
 x.setNow(event.closeAt+1);const started=await x.dispatch(0,'Race',{raceId:event.id});a.equal(started.status,'running');a.equal(started.roster.length,7);
 x.setNow(started.finishAt+1);const end=await x.dispatch(0,'Race',{raceId:event.id});
 a.equal(end.status,'finished');a.equal(end.results[0].afterClass,'C1');a.equal(end.results[0].instantPromotion,true);
});
