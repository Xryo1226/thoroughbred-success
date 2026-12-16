'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {authority,hash}=require('../functions/horse-proof.cjs');const auth=authority('rank-test-key-only-not-production-1234567890',{allowDev:true});
const core=require('../functions/rank-core.cjs'),engine=require('../functions/race-engine.cjs'),{service,PREFIX}=require('../functions/rank-service.cjs'),{DB}=require('./fake-db.cjs');
function horse(i,cls='C3',rp=1000){return {ownerUid:'u'+i,provenance:'server-v1',eligible:true,retired:true,class:cls,rp,cp:50,revision:0,snapshot:{name:'テスト馬'+i,stats:Array(6).fill(60+i%25),dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:[],combos:{}}}}
function entries(n,cls='C3'){return Array.from({length:n},(_,i)=>core.createEntry('u'+i,'h'+i,horse(i,cls),{style:engine.styles[i%4],jockey:i%40},0))}
const condition={venue:'東京',surface:'芝',dist:1600,going:'良'};
test('7–18 real horses; interpolation preserves first/last and balanced CP/RP',()=>{
 for(let n=7;n<=18;n++){const b=core.bracket(n),e=entries(n),points=e.map((x,i)=>core.pointChange(x,e,i+1));a.equal(points[0].cpDelta,core.BASE[b].cp[0]);a.equal(points.at(-1).cpDelta,-points[0].cpDelta);a.equal(points[0].rpDelta,core.BASE[b].rp[0]);a.equal(points.at(-1).rpDelta,-points[0].rpDelta);a.equal(points.reduce((s,p)=>s+p.cpDelta,0),0);a.equal(points.reduce((s,p)=>s+p.rpDelta,0),0)}
 for(let n=0;n<7;n++)a.equal(core.bracket(n),0);
});
test('class boundaries, instant special promotion, TP class factor, opponent RP',()=>{
 let e=entries(18,'C2');e[0].cp=1;let p=core.pointChange(e[0],e,1,true);a.equal(p.afterClass,'C1');a.equal(p.afterCp,50);a.equal(p.rpDelta,48);a.equal(p.tpDelta,97);a.equal(p.instantPromotion,true);
 e[0].cp=10;p=core.pointChange(e[0],e,18);a.equal(p.afterClass,'C3');a.equal(p.afterCp,50);
 e=entries(18,'A1');e[0].cp=80;p=core.pointChange(e[0],e,1,true);a.equal(p.afterClass,'A1');a.equal(p.afterCp,100);
 e[0].rp=800;let weak=core.pointChange(e[0],e,1).rpDelta;e[0].rp=1200;let strong=core.pointChange(e[0],e,1).rpDelta;a.ok(weak>strong);
});
test('forged, invalid and other owner data rejected',()=>{
 const h=horse(0);a.throws(()=>core.createEntry('u1','h0',h,{jockey:0,style:'先行'},0));a.throws(()=>core.validateHorse({...h,provenance:'local'},'u0'));a.throws(()=>core.validateHorse({...h,snapshot:{...h.snapshot,stats:[999,1,1,1,1,1]}},'u0'));a.throws(()=>core.validateHorse({...h,snapshot:{...h.snapshot,skills:['偽スキル']}},'u0'));a.throws(()=>core.createEntry('u0','h0',h,{jockey:99,style:'先行'},0));
});
test('real TS race engine deterministic, complete field 7–18, byte bounded',()=>{
 for(let n=7;n<=18;n++){const e=entries(n),r=engine.simulate(e,condition,123),r2=engine.simulate(e,condition,123);a.deepEqual(r,r2);a.equal(r.order.length,n);a.equal(new Set(r.order.map(x=>x.uid)).size,n);a.ok(r.frames.every(f=>f.length===n&&f.every(([pos,lane])=>Number.isFinite(pos)&&pos>=0&&lane>=0&&lane<5)));a.ok(JSON.stringify(r).length<700000)}
});
async function setup(n,cls='C3'){
 const db=new DB();let now=core.ROUND_MS*100+1000;const rank=service(db,{clock:()=>now,randomSeed:()=>123,verifyHorse:auth.verify});
 await db.collection(PREFIX+'Config').doc('main').set({enabled:true});
 for(let i=0;i<n;i++)await db.collection(PREFIX+'Horses').doc('h'+i).set(auth.certifyDev(horse(i,cls,1000+i),'h'+i,'fixture'+i,0,hash(i)));
 return {db,rank,setNow:v=>now=v,now:()=>now,join:(i,extra={})=>rank.join('u'+i,{horseId:'h'+i,style:'先行',jockey:i%40,trainerName:'調教師'+i,window:core.slot(now),...extra}),read:async(c,id)=>(await db.collection(PREFIX+c).doc(id).get()).data()};
}
test('6 players cancel with no awards and can enter again',async()=>{
 const x=await setup(6),r=await x.join(0);for(let i=1;i<6;i++)a.equal((await x.join(i)).id,r.id);
 x.setNow(r.closeAt+1);const s=await x.rank.getRace('u0',r.id);a.equal(s.status,'cancelled');a.equal((await x.read('Horses','h0')).rp,1000);a.equal(await x.read('Trainers','u0'),undefined);a.notEqual((await x.join(0)).id,r.id);
});
test('7 player race, owner-only, cancellation cutoff, consistent replay and atomic idempotent results',async()=>{
 const x=await setup(8);const r=await x.join(0);await a.rejects(x.join(0),/すでに/);await a.rejects(x.join(7,{horseId:'h0'}),/認証済み/);
 for(let i=1;i<7;i++)await x.join(i);
 await a.rejects(x.rank.getRace('u7',r.id),/出走者/);
 x.setNow(r.closeAt+1);const run=await x.rank.getRace('u0',r.id);a.equal(run.status,'running');a.ok(run.replay);a.equal(run.results,undefined);await a.rejects(x.rank.leave('u0',r.id),/取り消せません/);const peer=await x.rank.getRace('u1',r.id);a.equal(peer.replay,run.replay);
 x.setNow(run.finishAt+1);await Promise.all(Array.from({length:10},()=>x.rank.advance(r.id)));const end=await x.rank.getRace('u0',r.id);a.equal(end.status,'finished');a.equal(end.results.length,7);for(let i=0;i<7;i++){a.equal((await x.read('Horses','h'+i)).runs,1);a.equal((await x.read('Trainers','u'+i)).runs,1)}a.equal((await x.rank.leaderboard('horse')).length,8);
});
test('18 players fill one race; 19th gets a different room, no CPU',async()=>{
 const x=await setup(19);const all=await Promise.all(Array.from({length:19},(_,i)=>x.join(i)));a.equal(new Set(all.map(r=>r.id)).size,2);const r=await x.read('Races',all[0].id);a.equal(r.status,'running');a.equal(r.entries.length,18);a.equal(JSON.parse(r.replay).roster.length,18);const last=await x.read('Races',all[18].id);a.equal(last.entries.length,1);
});
test('special top 18; withdrawal allows next ranked in; winner promotion and non-selected no points',async()=>{
 const x=await setup(21,'C2'),ref=x.db.collection(PREFIX+'Races').doc('special1');await ref.set({id:'special1',kind:'special',class:'C2',condition,status:'open',openAt:x.now()-1,closeAt:x.now()+30000,registrationCount:0,entries:[]});
 for(let i=0;i<21;i++)await x.join(i,{specialId:'special1'});
 let s=await x.rank.getRace('u0','special1');a.equal(s.inCut,false);a.equal(s.registrationCount,21);
 await x.rank.leave('u20','special1');x.setNow(s.closeAt+1);await x.rank.advance('special1');let r=await x.read('Races','special1');a.equal(r.entries.length,18);a.ok(r.entries.some(e=>e.uid==='u2'));a.ok(!r.entries.some(e=>e.uid==='u0'||e.uid==='u1'||e.uid==='u20'));
 x.setNow(r.finishAt+1);await x.rank.advance('special1');r=await x.read('Races','special1');const winner=await x.read('Horses',r.results[0].horseId);a.equal(winner.class,'C1');a.equal(winner.specialWins,1);a.equal((await x.read('Horses','h0')).rp,1000);a.notEqual((await x.join(0)).id,'special1');
});
test('disabled production flag fails closed',async()=>{const db=new DB(),rank=service(db);await a.rejects(rank.state('u0'),/開発中/);await rank.tick()});
