/* Hostless Spark rehearsal: no official rank authority. Same frozen roster and seed on each client. */
(function(root){
 'use strict';
 const engine=typeof module==='object'&&module.exports?require('./functions/race-engine.cjs'):root.TSSparkEngine;
 const rank=typeof module==='object'&&module.exports?require('./functions/rank-core.cjs'):root.TSSparkRank;
 const NORMAL_MS=120000,SPECIAL_MS=300000,PREFIX='tsRankSpark01',START_DELAY=12000,READ_GRACE=1800;
 function endOf(now,kind='ordinary'){let duration=kind==='special'?SPECIAL_MS:NORMAL_MS;return (Math.floor(now/duration)+1)*duration}
 function raceId(kind,cls,end){return (kind==='special'?'s':'o')+'_'+cls+'_'+end}
 function parse(id){const m=/^([os])_(C[123]|B[12]|A[12])_(\d{13})$/.exec(id);if(!m)return null;const end=Number(m[3]),kind=m[1]==='s'?'special':'ordinary';if(kind==='special'&&m[2]==='C3'||end%(kind==='special'?SPECIAL_MS:NORMAL_MS)!==0)return null;return {kind,class:m[2],end,id}}
 function path(r){return PREFIX+'/rounds/'+r.kind+'/'+r.class+'/'+r.end}
 function hash32(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
 function condition(r){return rank.conditionsFor(r.class,Math.floor(r.end/NORMAL_MS)-1)}
 function entryOf(uid,v,r){
  try{
   if(!rank.id(uid)||!v||v.end!==r.end||v.class!==r.class||!Number.isInteger(v.joinedAt)||v.joinedAt<r.end-(r.kind==='special'?SPECIAL_MS:NORMAL_MS)||v.joinedAt>=r.end)return null;
   if(typeof v.snapshot!=='string'||v.snapshot.length>4500)return null;
   const h={ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,class:r.class,cp:v.cp,rp:v.rp,revision:0,snapshot:JSON.parse(v.snapshot)};
   return {...rank.createEntry(uid,uid+'_'+v.horseId,h,{style:v.style,jockey:v.jockey},v.joinedAt),trainerName:rank.cleanName(v.trainerName)};
  }catch{return null}
 }
 function entries(raw,r){return Object.entries(raw||{}).flatMap(([uid,v])=>{const e=entryOf(uid,v,r);return e?[e]:[]}).sort((a,b)=>a.registeredAt-b.registeredAt||(a.uid<b.uid?-1:a.uid>b.uid?1:0))}
 function group(all,uid,special){if(special){let top=rank.specialSelection(all);return {number:0,list:top,selected:top.some(e=>e.uid===uid)}}const i=all.findIndex(e=>e.uid===uid);if(i<0)return {number:-1,list:[],selected:false};const number=Math.floor(i/18);return {number,list:all.slice(number*18,number*18+18),selected:true}}
 const roster=e=>e.map(x=>({uid:x.uid,name:x.snapshot.name,horseId:x.horseId,rp:x.rp,style:x.style,jockey:x.jockey}));
 function openView(r,all,uid,now){const g=group(all,uid,r.kind==='special');return{id:r.id,kind:r.kind,class:r.class,condition:condition(r),status:'open',registrationCount:all.length,closeAt:r.end,serverNow:now,roster:roster(g.list),inCut:g.selected,selected:null}}
 function frozen(r,all,uid){
  const g=group(all,uid,r.kind==='special'),base={id:r.id,kind:r.kind,class:r.class,condition:condition(r),registrationCount:all.length,closeAt:r.end,roster:roster(g.list),selected:g.selected,startAt:r.end+START_DELAY};
  if(!g.selected)return {...base,status:'cancelled',reason:'出走枠外となりました。ポイント変動はありません。',finishAt:r.end+READ_GRACE};
  if(g.list.length<7)return {...base,status:'cancelled',reason:'参加者が6人以下のため開催中止。ポイント変動はありません。',finishAt:r.end+READ_GRACE};
  const seed=hash32(r.id+'|'+g.number+'|'+g.list.map(e=>e.uid+':'+e.horseId).join('|')),game=engine.simulate(g.list,base.condition,seed,r.kind==='special');
  const results=rank.results(g.list,game.order,r.kind==='special');
  const replay=JSON.stringify({pace:game.pace,frames:game.frames,intervalMs:game.intervalMs,durationMs:game.durationMs,roster:game.roster});
  return {...base,status:'running',replay,results,finishAt:base.startAt+game.durationMs};
 }
 function view(f,now){if(f.status==='cancelled')return {...f,serverNow:now};if(now<f.finishAt){const {results,...rest}=f;return {...rest,serverNow:now,status:'running'}}return {...f,serverNow:now,status:'finished'}}
 const api={NORMAL_MS,SPECIAL_MS,PREFIX,START_DELAY,READ_GRACE,endOf,raceId,parse,path,hash32,entries,group,condition,openView,frozen,view};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.TSSparkCore=api;
})(typeof window==='object'?window:{});
