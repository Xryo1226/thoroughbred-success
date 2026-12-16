(function(root){
'use strict';
const S=typeof module==='object'&&module.exports?require('./spark-core.js'):root.TSSparkCore;
const R=typeof module==='object'&&module.exports?require('./functions/rank-core.cjs'):root.TSSparkRank;
const E=typeof module==='object'&&module.exports?require('./functions/race-engine.cjs'):root.TSSparkEngine;
function service({uid,db,clock=Date.now,storage,source,trainerName}){
 const P=S.PREFIX,lockPath=P+'/active/'+uid,cache=new Map(),assert=R.assert;
 const load=()=>{try{return storage.get()||{}}catch{return {}}};
 const current=()=>{const d=load();return {ratings:d.ratings||{},trainer:d.trainer||{tp:0,runs:0,wins:0},settled:d.settled||[],last:d.last||null,pending:d.pending||null}};
 const save=d=>storage.set(d);
 function horses(){const d=current();return source().map(h=>({...h,...(d.ratings[h.id]||{class:h.class||'C3',cp:50,rp:1000,runs:0,wins:0,specialWins:0})})).filter(h=>{try{R.validateHorse({...h,ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,revision:0},uid);return true}catch{return false}})}
 const name=()=>R.cleanName(typeof trainerName==='function'?trainerName():trainerName);
 const ownEntry=(r)=>S.path(r)+'/'+uid;
 async function release(r){
  // A cold RTDB transaction can first receive null even when a lock exists.
  // Returning undefined in that case aborts without checking the server.
  for(let attempt=0;attempt<3;attempt++){
   let error;
   try{await db.transaction(lockPath,x=>x==null||x.id===r.id?null:undefined)}catch(err){error=err}
   const after=await db.get(lockPath);
   if(!after||after.id!==r.id)return;
   if(attempt===2){if(error)throw error;throw Error('参加ロックを解除できませんでした。もう一度お試しください')}
  }
 }
 async function publish(d){
  if(!d.pending)return;
  const p=d.pending,t=d.trainer,h=d.ratings[p.horseId];
  try{
   await db.set(P+'/trainerRanks/'+uid,{name:name(),tp:t.tp,runs:t.runs,wins:t.wins});
   if(h)await db.set(P+'/horseRanks/'+uid+'_'+p.horseId,{ownerUid:uid,horseId:p.horseId,name:p.name,class:h.class,rp:h.rp,runs:h.runs,wins:h.wins});
   const latest=current();if(latest.pending?.raceId===p.raceId){latest.pending=null;save(latest)}
  }catch{} // test ranking may sync on the next successful state read; local result retained
 }
 async function finish(r,v){
  let d=current();
  if(!d.settled.includes(r.id)){
   const p=v.results?.find(x=>x.uid===uid);
   if(p){const localHorseId=p.horseId.slice(uid.length+1);const old=d.ratings[localHorseId]||{runs:0,wins:0,specialWins:0},win=p.place===1?1:0;
    d.ratings[localHorseId]={class:p.afterClass,cp:p.afterCp,rp:p.afterRp,runs:(old.runs||0)+1,wins:(old.wins||0)+win,specialWins:(old.specialWins||0)+(r.kind==='special'?win:0)};
    d.trainer={tp:(d.trainer.tp||0)+p.tpDelta,runs:(d.trainer.runs||0)+1,wins:(d.trainer.wins||0)+win};
    d.pending={raceId:r.id,horseId:localHorseId,name:p.name};
   }
   const {replay,...last}=v;d.last=last;d.settled=[...d.settled,r.id].slice(-200);save(d);
  }
  await release(r).catch(()=>{});await publish(current());return v;
 }
 async function race(id){
  const r=S.parse(id);assert(r,'レースIDが不正です');const now=clock(),d=current();
  if(d.last?.id===id&&d.settled.includes(id)){await release(r).catch(()=>{});return {...d.last,serverNow:now}}
  let all=S.entries(await db.get(S.path(r)),r);
  assert(all.some(e=>e.uid===uid),'このレースへの登録がありません');
  if(now<r.end+S.READ_GRACE)return S.openView(r,all,uid,now);
  let f=cache.get(id);if(!f){f=S.frozen(r,all,uid);cache.set(id,f);if(cache.size>4)cache.delete(cache.keys().next().value)}
  const v=S.view(f,now);if(['finished','cancelled'].includes(v.status))return finish(r,v);
  return v;
 }
 async function state(){
  const now=clock(),lock=await db.get(lockPath);let active=null;
  if(lock?.id&&S.parse(lock.id)){
   const r=S.parse(lock.id),e=await db.get(ownEntry(r));
   if(e)active=await race(r.id);
   else{try{await release(r)}catch{}}
  }
  const d=current();if(!active&&d.last)active={...d.last,serverNow:now};if(d.pending)await publish(d);
  const end=S.endOf(now),window=end/R.ROUND_MS-1,sp=S.endOf(now,'special');
  return{serverNow:now,window,closeAt:end,horses:horses(),trainer:current().trainer,active,special:R.CLASSES.slice(1).map(cls=>({id:S.raceId('special',cls,sp),class:cls,condition:S.condition({class:cls,end:sp}),openAt:sp-S.SPECIAL_MS,closeAt:sp,registrationCount:null})),conditions:Object.fromEntries(R.CLASSES.map(cls=>[cls,S.condition({class:cls,end})])),jockeys:E.jockeyNames};
 }
 async function join(choice){
  const now=clock(),h=horses().find(x=>x.id===choice.horseId);assert(h,'出走馬が見つかりません');
  const r=choice.specialId?S.parse(choice.specialId):S.parse(S.raceId('ordinary',h.class,(choice.window+1)*R.ROUND_MS));
  assert(r&&r.class===h.class&&r.end===S.endOf(now,r.kind)&&r.end-now>200,'締切が更新されました。再読み込みしてください');
  const e=R.createEntry(uid,h.id,{...h,ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,revision:0},choice,now);
  const lock={id:r.id,kind:r.kind,class:r.class,end:r.end,releaseAt:r.end+120000,horseId:h.id};
  let claimed=false;
  for(let attempt=0;attempt<3&&!claimed;attempt++){
   claimed=await db.transaction(lockPath,x=>!x||x.releaseAt<=clock()?lock:undefined);
   if(claimed)break;
   const old=await db.get(lockPath);
   if(!old)continue;
   const previous=S.parse(old.id);
   if(!previous)break;
   const entry=await db.get(ownEntry(previous));
   if(entry&&!current().settled.includes(previous.id)){
    if(old.id===r.id&&old.horseId===h.id)return race(r.id);
    throw Error('すでに別のレースに登録しています');
   }
   // Recover a canceled/settled entry without removing another race's lock.
   await release(previous);
  }
  if(!claimed)throw Error('参加ロックを取得できませんでした。もう一度お試しください');
  try{await db.set(ownEntry(r),{horseId:h.id,class:r.class,end:r.end,cp:e.cp,rp:e.rp,style:e.style,jockey:e.jockey,trainerName:name(),snapshot:JSON.stringify(e.snapshot),joinedAt:db.timestamp()})}
  catch(err){await release(r).catch(()=>{});throw err}
  return race(r.id);
 }
 async function leave(id){
  const r=S.parse(id);assert(r&&clock()<r.end,'出走確定後は取り消せません');
  const lock=await db.get(lockPath);assert(lock?.id===id,'登録がありません');await db.remove(ownEntry(r));await release(r);return {ok:true}
 }
 async function leaderboard(type){
  assert(type==='horse'||type==='trainer','ランキング種別が不正です');
  const key=type==='horse'?'rp':'tp',path=P+(type==='horse'?'/horseRanks':'/trainerRanks');
  const raw=await db.top(path,key,50);
  return Object.entries(raw||{}).map(([id,h])=>({id,...h})).filter(x=>typeof x.name==='string'&&Number.isFinite(x[key])).sort((a,b)=>b[key]-a[key]||(a.id<b.id?-1:1)).slice(0,50).map((x,i)=>({...x,rank:i+1}));
 }
 async function call(op,d={}){db.check();switch(op){case 'State':return state();case 'Join':return join(d);case 'Leave':return leave(d.raceId);case 'Race':return race(d.raceId);case 'Leaderboard':return leaderboard(d.type);default:throw Error('未対応の操作です')}}
 return {call};
}
if(typeof module==='object'&&module.exports)module.exports={service};else root.TSSparkService={service};
})(typeof window==='object'?window:{});
