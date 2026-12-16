'use strict';
const crypto=require('node:crypto');
const core=require('./rank-core.cjs');
const engine=require('./race-engine.cjs');
const {assert,CLASSES,id}=core;
const PREFIX='tsRankV1';
function service(db,{clock=Date.now,randomSeed=()=>crypto.randomBytes(4).readUInt32LE(0),simulate=engine.simulate,prefix=PREFIX,verifyHorse=()=>{throw Error('サーバー育成証明の設定がありません')}}={}){
 const coll=n=>db.collection(prefix+n);
 const config=coll('Config').doc('main'), horses=coll('Horses'), trainers=coll('Trainers'),races=coll('Races'),locks=coll('Locks'),queues=coll('Queues');
 const data=s=>s.exists?s.data():null;
 const checkEnabled=async()=>{assert((await config.get()).data()?.enabled===true,'全国戦は開発中です。現在は公開していません')};
 function raceView(r,uid,reg,now=clock()){
   if(!r)return null;
   const mine=r.entries?.find(e=>e.uid===uid);
   return {id:r.id,kind:r.kind,class:r.class,condition:r.condition,status:r.status,closeAt:r.closeAt,registrationCount:r.kind==='special'?r.registrationCount:r.entries.length,entered:!!mine||!!reg,selected:r.status==='open'?null:!!mine,startAt:r.startAt||null,finishAt:r.finishAt||null,serverNow:now,roster:r.entries.map(e=>({name:e.snapshot.name,uid:e.uid,rp:e.rp,horseId:e.horseId,style:e.style,jockey:e.jockey})),
      ...(mine&&r.replay&&['running','finished'].includes(r.status)?{replay:r.replay}:{}),
      ...(r.status==='finished'&&mine?{results:r.results}:{}),
      ...(r.status==='cancelled'?{reason:'参加者が6人以下のため開催中止'}:{})};
 }
 function isActive(lock,r,uid){return !!lock?.activeRaceId&&!!r&&(r.status==='open'||(r.status==='running'&&r.entries.some(e=>e.uid===uid)))}
 async function readLock(tx,uid){const ref=locks.doc(uid),l=data(await tx.get(ref))||{},r=l.activeRaceId?data(await tx.get(races.doc(l.activeRaceId))):null;return {ref,l,r,active:isActive(l,r,uid)}}
 function nextLock(l,r,uid){return {activeRaceId:null,lastRaceId:r&&r.entries.some(e=>e.uid===uid)&&['finished','cancelled'].includes(r.status)?r.id:l.lastRaceId||null}}
 async function join(uid,choice){
   await checkEnabled();assert(id(uid)&&id(choice?.horseId),'参加情報が不正です');const horseRef=horses.doc(choice.horseId),newRef=races.doc(),trainerName=core.cleanName(choice.trainerName);
   const joined=await db.runTransaction(async tx=>{
     const now=clock();const h=data(await tx.get(horseRef));verifyHorse(h,choice.horseId,uid);const entry={...core.createEntry(uid,choice.horseId,h,choice,now),trainerName};
     const l=await readLock(tx,uid);assert(!l.active,'すでに別のレースに登録しています');
     const old=nextLock(l.l,l.r,uid);
     if(choice.specialId!=null){
       assert(id(choice.specialId),'レースIDが不正です');const ref=races.doc(choice.specialId),r=data(await tx.get(ref));
       assert(r&&r.kind==='special'&&r.class===h.class&&r.class!=='C3'&&r.status==='open'&&now>=r.openAt&&now<r.closeAt,'特別競走の登録期間・出走条件を確認してください');
       const registration=ref.collection('registrations').doc(uid);
       assert(!(await tx.get(registration)).exists,'すでに登録済みです');
       tx.create(registration,entry);tx.update(ref,{registrationCount:r.registrationCount+1});tx.set(l.ref,{...old,activeRaceId:r.id});
       return r.id;
     }
     const window=core.slot(now);assert(choice.window===window,'開催枠が更新されました。再読み込みしてください');
     const ptr=queues.doc(h.class+'_'+window),p=data(await tx.get(ptr));
     let ref=p?.raceId?races.doc(p.raceId):newRef,r=p?.raceId?data(await tx.get(ref)):null;
     if(!r||r.status!=='open'||r.entries.length>=18||now>=r.closeAt){
       ref=newRef;r={id:ref.id,kind:'ordinary',class:h.class,condition:core.conditionsFor(h.class,window),status:'open',openAt:window*core.ROUND_MS,closeAt:(window+1)*core.ROUND_MS,entries:[],registrationCount:0};
     }
     const entries=[...r.entries,entry];assert(entries.length<=18&&!entries.slice(0,-1).some(e=>e.uid===uid||e.horseId===entry.horseId),'重複登録です');
     const next={...r,entries,registrationCount:entries.length,closeAt:entries.length===18?now:r.closeAt};
     tx.set(ref,next);tx.set(ptr,{raceId:ref.id});tx.set(l.ref,{...old,activeRaceId:ref.id});
     return ref.id;
   });
   await advance(joined).catch(()=>{});return getRace(uid,joined);
 }
 async function leave(uid,raceId){
   await checkEnabled();assert(id(raceId),'レースIDが不正です');
   await db.runTransaction(async tx=>{
     const now=clock();const l=await readLock(tx,uid),r=l.r;
     assert(l.active&&r.id===raceId&&r.status==='open'&&now<r.closeAt,'出走確定後は取り消せません');
     const ref=races.doc(r.id);
     if(r.kind==='special'){const reg=ref.collection('registrations').doc(uid);assert((await tx.get(reg)).exists,'登録がありません');tx.delete(reg);tx.update(ref,{registrationCount:Math.max(0,r.registrationCount-1)})}
     else{const entries=r.entries.filter(e=>e.uid!==uid);assert(entries.length!==r.entries.length,'登録がありません');tx.update(ref,{entries,registrationCount:entries.length})}
     tx.set(l.ref,{activeRaceId:null,lastRaceId:l.l.lastRaceId||null});
   });return {ok:true};
 }
 async function advance(raceId){
   assert(id(raceId),'レースIDが不正です');const ref=races.doc(raceId),now=clock(),seed=randomSeed();
   // Freeze the roster and replay in a single server transaction. No host and no client RNG.
   await db.runTransaction(async tx=>{
     const r=data(await tx.get(ref));if(!r||r.status!=='open'||now<r.closeAt)return;
     let entries=r.entries;
     if(r.kind==='special'){
       const q=await tx.get(ref.collection('registrations').orderBy('rp','desc').limit(18));
       entries=q.docs.map(s=>s.data());
     }
     assert(entries.length<=18&&new Set(entries.map(e=>e.uid)).size===entries.length&&new Set(entries.map(e=>e.horseId)).size===entries.length,'出走データが重複しています');
     // Re-validate authoritative state/ownership at cutoff, not the client payload.
     const checked=await Promise.all(entries.map(async e=>{
       const [hs,ls]=await Promise.all([tx.get(horses.doc(e.horseId)),tx.get(locks.doc(e.uid))]);const h=data(hs);
       try{assert(data(ls)?.activeRaceId===r.id&&h.class===r.class&&h.revision===e.revision&&h.rp===e.rp&&h.cp===e.cp,'登録後にデータが変わりました');verifyHorse(h,e.horseId,e.uid);const fresh=core.createEntry(e.uid,e.horseId,h,e,e.registeredAt);return {...fresh,trainerName:e.trainerName}}catch{return null}
     }));
     // Normally all entrants are valid because their account is reserved. A bad/missing entry cannot be replaced with a CPU.
     entries=checked.filter(Boolean);
     if(entries.length<7){tx.update(ref,{status:'cancelled',entries,cancelledAt:now});return}
     const game=simulate(entries,core.validateCondition(r.condition),seed,r.kind==='special'),res=core.results(entries,game.order,r.kind==='special');
     const replay=JSON.stringify({pace:game.pace,frames:game.frames,intervalMs:game.intervalMs,durationMs:game.durationMs,roster:game.roster});
     assert(Buffer.byteLength(replay,'utf8')<700000,'リプレイが上限を超過しました');
     const startAt=now+5000,finishAt=startAt+game.durationMs;
     tx.update(ref,{entries,status:'running',startAt,finishAt,seed,replay,results:res});
   });
   // Points become official only after the playback window. All horse/trainer updates and race finalization share one transaction.
   await db.runTransaction(async tx=>{
     const r=data(await tx.get(ref));if(!r||r.status!=='running'||now<r.finishAt)return;
     const rows=await Promise.all(r.entries.map(async e=>{
       const hr=horses.doc(e.horseId),tr=trainers.doc(e.uid),lr=locks.doc(e.uid);
       const [hs,ts,ls]=await Promise.all([tx.get(hr),tx.get(tr),tx.get(lr)]);const h=data(hs),t=data(ts)||{},l=data(ls);
       verifyHorse(h,e.horseId,e.uid);core.validateHorse(h,e.uid);assert(h.class===r.class&&h.cp===e.cp&&h.rp===e.rp&&h.revision===e.revision&&l?.activeRaceId===r.id,'確定時の競走馬データが一致しません');
       return {e,h,t,hr,tr,lr,l};
     }));
     const computed=core.results(r.entries,r.results.map(({uid,horseId,num,place,name,time})=>({uid,horseId,num,place,name,time})),r.kind==='special');
     for(const {e,h,t,hr,tr,lr,l} of rows){
       const p=computed.find(x=>x.uid===e.uid),win=p.place===1?1:0;
       tx.update(hr,{class:p.afterClass,cp:p.afterCp,rp:p.afterRp,revision:h.revision+1,runs:(h.runs||0)+1,wins:(h.wins||0)+win,specialWins:(h.specialWins||0)+(r.kind==='special'?win:0),lastRaceId:r.id});
       tx.set(tr,{name:e.trainerName,tp:(t.tp||0)+p.tpDelta,runs:(t.runs||0)+1,wins:(t.wins||0)+win,specialWins:(t.specialWins||0)+(r.kind==='special'?win:0)});
       tx.set(lr,{...l,activeRaceId:null,lastRaceId:r.id});
     }
     tx.update(ref,{status:'finished',settledAt:now,results:computed});
   });
 }
 async function getRace(uid,raceId){
   await checkEnabled();assert(id(raceId),'レースIDが不正です');const ref=races.doc(raceId),before=data(await ref.get());assert(before,'レースが見つかりません');
   // Only entrants, including unsuccessful special registrations, can request the race today.
   const reg=before.kind==='special'?data(await ref.collection('registrations').doc(uid).get()):null;
   assert(reg||before.entries.some(e=>e.uid===uid),'このレースの出走者ではありません');
   if((before.status==='open'&&clock()>=before.closeAt)||(before.status==='running'&&clock()>=before.finishAt))await advance(raceId);
   const r=data(await ref.get());const view=raceView(r,uid,reg);
   if(r.kind==='special'&&r.status==='open'){const top=await ref.collection('registrations').orderBy('rp','desc').limit(18).get();view.roster=top.docs.map(x=>{const e=x.data();return {name:e.snapshot.name,uid:e.uid,rp:e.rp,horseId:e.horseId,style:e.style,jockey:e.jockey}});view.inCut=!!reg&&view.roster.some(e=>e.uid===uid);}
   return view;
 }
 async function state(uid){
   await checkEnabled();const now=clock(),window=core.slot(now),l=data(await locks.doc(uid).get())||{};
   let active=null,lastRaceId=l.lastRaceId||null;
   if(l.activeRaceId){
     const r=data(await races.doc(l.activeRaceId).get());
     if(r){try{active=await getRace(uid,r.id)}catch(err){if(r.status==='open'||r.status==='running'&&r.entries.some(e=>e.uid===uid))throw err}}
     if(active&&['cancelled','finished'].includes(active.status))lastRaceId=active.id;
     if(r&&(r.status==='cancelled'||r.status==='finished'||r.status==='running'&&!r.entries.some(e=>e.uid===uid))){
       await db.runTransaction(async tx=>{const v=await readLock(tx,uid);if(v.l.activeRaceId===r.id&&!v.active)tx.set(v.ref,nextLock(v.l,v.r,uid))});
     }
   }
   if(!active&&lastRaceId){try{active=await getRace(uid,lastRaceId)}catch{}}
   const [hs,ts,sp]=await Promise.all([horses.where('ownerUid','==',uid).limit(200).get(),trainers.doc(uid).get(),races.where('kind','==','special').where('closeAt','>',now).orderBy('closeAt','asc').limit(30).get()]);
   const own=hs.docs.flatMap(s=>{const h=s.data();try{verifyHorse(h,s.id,uid);return [{id:s.id,snapshot:core.validateHorse(h,uid),class:h.class,cp:h.cp,rp:h.rp,runs:h.runs||0,wins:h.wins||0,specialWins:h.specialWins||0}]}catch{return []}});
   const special=sp.docs.map(s=>s.data()).filter(r=>r.status==='open').map(r=>({id:r.id,class:r.class,condition:r.condition,openAt:r.openAt,closeAt:r.closeAt,registrationCount:r.registrationCount}));
   return {serverNow:now,window,closeAt:(window+1)*core.ROUND_MS,horses:own,trainer:data(ts)||{tp:0,runs:0,wins:0},active,special,conditions:Object.fromEntries(CLASSES.map(c=>[c,core.conditionsFor(c,window)])),jockeys:engine.jockeyNames};
 }
 async function leaderboard(type){
   await checkEnabled();assert(['horse','trainer'].includes(type),'ランキング種別が不正です');
   const q=type==='horse'?horses.where('eligible','==',true).where('provenance','==','server-v1').orderBy('rp','desc'):trainers.orderBy('tp','desc');
   const s=await q.limit(50).get(),rows=[];for(const doc of s.docs){const h=doc.data();if(type==='horse'){try{verifyHorse(h,doc.id,h.ownerUid)}catch{continue}}rows.push(type==='horse'?{rank:rows.length+1,id:doc.id,name:h.snapshot.name,class:h.class,rp:h.rp,runs:h.runs||0,wins:h.wins||0}:{rank:rows.length+1,name:h.name,tp:h.tp,runs:h.runs,wins:h.wins})}return rows;
 }
 async function tick(){
   if((await config.get()).data()?.enabled!==true)return;
   const now=clock(),[a,b]=await Promise.all([races.where('status','==','open').where('closeAt','<=',now).orderBy('closeAt').limit(30).get(),races.where('status','==','running').where('finishAt','<=',now).orderBy('finishAt').limit(30).get()]);
   const work=[...a.docs,...b.docs];for(let i=0;i<work.length;i+=5){const rows=await Promise.allSettled(work.slice(i,i+5).map(s=>advance(s.id)));for(const r of rows)if(r.status==='rejected')console.error('rank settlement failed',r.reason?.message)}
 }
 return {join,leave,getRace,state,leaderboard,tick,advance};
}
module.exports={service,PREFIX};
