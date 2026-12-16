'use strict';
const test=require('node:test'),a=require('node:assert/strict');
const {authority,hash}=require('../functions/horse-proof.cjs'),{trainingService,rng}=require('../functions/training-service.cjs'),{service,PREFIX}=require('../functions/rank-service.cjs'),core=require('../functions/training-core.cjs'),{DB}=require('./fake-db.cjs');
const key='test-secret-never-use-in-deployment-0123456789',auth=authority(key,{allowDev:true}),prod=authority(key);
async function setup(){
 const db=new DB();let now=1200001,seq=0;
 await db.collection(PREFIX+'Config').doc('main').set({enabled:true,trainingPreview:true});
 const training=trainingService(db,{authority:auth,devOnly:true,clock:()=>now,seed:()=>hash(++seq)}),rank=service(db,{verifyHorse:auth.verify,clock:()=>now});
 const start=(uid='u0',name='テスト馬',requestId='start1')=>training.start(uid,{name,requestId});
 const action=(c,action,requestId='req'+c.sequence,uid='u0')=>training.apply(uid,{careerId:c.id,sequence:c.sequence,requestId,action});
 return {db,training,rank,start,action,next:()=>now+=1100,read:async(c,id)=>(await db.collection(PREFIX+c).doc(id).get()).data()};
}
test('server generates initial stats, rejects supplied values and repeat reroll of same request',async()=>{
 const x=await setup(),c=await x.start();a.equal(c.sequence,0);a.equal(c.horse.age,2);a.equal(c.horse.w,21);a.deepEqual(await x.start(),c);
 await a.rejects(x.training.start('u0',{name:'偽造',requestId:'aaa',stats:[120,120,120,120,120,120]}),/不正/);
 await a.rejects(x.start('u0','別馬','start2'),/育成中/);
 await a.rejects(x.start('u0','別馬','start1'),/異なります/);
});
test('no client XP, caps, RNG, items, result, or gold skill injection',async()=>{
 const x=await setup(),c=await x.start();
 for(const action of [{type:'train',index:0,xp:[999,999,999]},{type:'train',index:0,seed:1},{type:'train',index:-1},{type:'upgrade',index:0,count:999},{type:'skill',skill:'異次元の末脚'},{type:'race',rank:1},{type:'item',gems:999},{type:'retire',stats:[150,150,150,150,150,150]}])await a.rejects(x.action(c,action));
 await a.rejects(x.action(c,{type:'upgrade',index:0,count:1}),/経験値/);
 a.deepEqual(await x.training.state('u0'),c);
});
test('exactly once same operation; concurrent contradictory operations, other owner, stale sequence',async()=>{
 const x=await setup(),c=await x.start(),v=await Promise.all(Array.from({length:12},()=>x.action(c,{type:'train',index:0})));
 a.ok(v.every(r=>r.sequence===1));a.deepEqual(v[0],v.at(-1));a.deepEqual(await x.training.state('u0'),v[0]);
 await a.rejects(x.action(c,{type:'rest'}),/古い|異なります/);
 await a.rejects(x.action(v[0],{type:'rest'},'foreign','u1'),/所有馬/);
 const pair=await Promise.allSettled([x.action(v[0],{type:'rest'},'one'),x.action(v[0],{type:'rest'},'two')]);a.equal(pair.filter(z=>z.status==='fulfilled').length,1);
 a.equal((await x.training.state('u0')).sequence,2);
});
test('audit chain reconstructs server generated horse and accepted actions; failed spend is atomic',async()=>{
 const x=await setup();let c=await x.start();for(let i=0;i<16;i++){const h=c.horse;c=await x.action(c,h.energy>=55&&!h.injury?{type:'train',index:i%5}:{type:'rest'})}
 const before=c;await a.rejects(x.action(c,{type:'upgrade',index:0,count:120}));a.deepEqual(await x.training.state('u0'),before);
 c=await x.action(c,{type:'retire'});const ref=x.db.collection(PREFIX+'Careers').doc(c.id),records=(await ref.collection('actions').get()).docs.map(s=>s.data()).sort((a,b)=>a.sequence-b.sequence);
 let h=null,prev='0'.repeat(64);
 for(const rec of records){const {auditHash,...payload}=rec;a.equal(payload.previousHash,prev);a.equal(hash(payload),auditHash);h=rec.sequence===0?core.initial(rec.action.name,rng(rec.entropy)):core.reduce(h,rec.action,rng(rec.entropy)).horse;a.equal(hash(h),rec.resultHash);prev=auditHash}
 a.deepEqual(h,c.horse);a.equal(c.status,'retired');a.equal(records.length,c.sequence+1);
 const saved=await x.read('Horses',c.rankHorseId);a.equal(saved.proof.auditHash,prev);a.ok(auth.verify(saved,c.rankHorseId,'u0'));a.equal(saved.rp,1000);a.equal(saved.cp,50);a.equal(saved.class,'C3');
});
test('signed retirement appears in dev rank; no re-retire, no official admission, no other owner',async()=>{
 const x=await setup(),c=await x.start(),r=await x.action(c,{type:'retire'});a.deepEqual(await x.action(c,{type:'retire'}),r);
 await a.rejects(x.action(r,{type:'retire'}),/更新|引退/);
 const h=await x.read('Horses',r.rankHorseId);a.throws(()=>prod.verify(h,r.rankHorseId,'u0'),/正式|承認/);
 a.throws(()=>auth.verify(h,'reused','u0'),/一致/);a.throws(()=>auth.verify({...h,ownerUid:'u1'},r.rankHorseId,'u1'),/一致/);
 const s=await x.rank.state('u0');a.equal(s.horses[0].id,r.rankHorseId);a.equal((await x.rank.leaderboard('horse')).length,1);
 const joined=await x.rank.join('u0',{horseId:r.rankHorseId,style:'先行',jockey:0,trainerName:'調教師',window:s.window});a.equal(joined.status,'open');
});
test('forged provenance, signed snapshot changes and copied signatures rejected in state, leaderboard, join',async()=>{
 const x=await setup(),c=await x.start(),r=await x.action(c,{type:'retire'}),ref=x.db.collection(PREFIX+'Horses').doc(r.rankHorseId),h=await x.read('Horses',r.rankHorseId);
 for(const forged of [{...h,proof:null},{...h,snapshot:{...h.snapshot,stats:[120,120,120,120,120,120]}},{...h,snapshot:{...h.snapshot,skills:['末脚○','大舞台○']}},{...h,snapshot:{...h.snapshot,adapt:10}},{...h,snapshot:{...h.snapshot,surface:'万能',surfaceAdapt45:4}}]){
  if(hash(forged.snapshot)===hash(h.snapshot)&&forged.proof!==null)continue;
  await ref.set(forged);a.equal((await x.rank.state('u0')).horses.length,0);a.equal((await x.rank.leaderboard('horse')).length,0);await a.rejects(x.rank.join('u0',{horseId:r.rankHorseId,style:'先行',jockey:0,trainerName:'調教師',window:1000/1000+9}),/証明|不正/);
 }
});
test('training preview cannot run without explicit dev flag/config; production cannot mint',async()=>{
 const x=await setup(),off=trainingService(x.db,{authority:auth});await a.rejects(off.start('u0',{name:'テスト',requestId:'s'}),/開発中/);
 await x.db.collection(PREFIX+'Config').doc('main').set({enabled:true,trainingPreview:false});await a.rejects(x.start(),/開発中/);
 a.throws(()=>prod.certifyDev({},'h','c',0,'0'.repeat(64)),/正式登録/);
});

test('retirement refuses an altered server snapshot or broken audit record; no certificate is written',async()=>{
 const x=await setup(),c=await x.start(),r=await x.action(c,{type:'train',index:0}),ref=x.db.collection(PREFIX+'Careers').doc(c.id),original=await x.read('Careers',c.id);
 await ref.set({...original,horse:{...original.horse,stats:Array(6).fill(120),peakStats:Array(6).fill(120)}});
 await a.rejects(x.action(r,{type:'retire'}),/状態が一致/);a.equal((await x.rank.state('u0')).horses.length,0);
 await ref.set(original);const log=ref.collection('actions').doc('1'),old=(await log.get()).data();await log.set({...old,resultHash:'f'.repeat(64)});
 await a.rejects(x.action(r,{type:'retire'}),/履歴が一致/);a.equal((await x.rank.state('u0')).horses.length,0);
 await log.set(old);a.equal((await x.action(r,{type:'retire'})).status,'retired');
});
