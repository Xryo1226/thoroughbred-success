(function(root){
'use strict';
const E=typeof module==='object'&&module.exports?require('./functions/race-engine.cjs'):root.TSSparkEngine;
const R=typeof module==='object'&&module.exports?require('./functions/rank-core.cjs'):root.TSSparkRank;
const V=typeof module==='object'&&module.exports?require('./spark2-race-view.js'):root.TSNationRaceView58;
const PREFIX='tsRankSpark02', WAIT=600000, SPECIAL=300000, GRACE=1800, START=10000;
const SURFACES=['芝','ダート'];
const queueKey=(cls,surface)=>cls+(surface==='芝'?'_t':surface==='ダート'?'_d':'');
const id=(kind,cls,end,surface)=>(kind==='special'?'s':'o')+'_'+queueKey(cls,surface)+'_'+end;
function parse(value){const m=/^([os])_(C[123]|B[12]|A[12])(?:_([td]))?_(\d{13})$/.exec(value||'');if(!m)return null;const kind=m[1]==='s'?'special':'ordinary',end=+m[4];if(kind==='special'&&(m[2]==='C3'||end%SPECIAL))return null;return {id:value,kind,class:m[2],end,...(m[3]?{surface:m[3]==='t'?'芝':'ダート'}:{})}}
const deadline=r=>r.kind==='special'?r.end:r.end+WAIT;
const path=r=>PREFIX+'/rounds/'+r.kind+'/'+queueKey(r.class,r.surface)+'/'+r.end;
const specialEnd=now=>(Math.floor(now/SPECIAL)+1)*SPECIAL;
function condition(r,list,at){
 if(!r.surface)return R.conditionsFor(r.class,Math.floor(r.end/R.ROUND_MS));
 if(!list||!Number.isFinite(at))return {surface:r.surface};
 const seed=r.id+'|'+at+'|'+list.map(e=>e.uid+':'+e.horseId+':'+e.registeredAt).join('|');
 const venues=Object.keys(E.courses).filter(v=>E.courses[v][r.surface]?.length),venue=venues[hash32(seed+'|venue')%venues.length],ds=E.courses[venue][r.surface];
 return {surface:r.surface,venue,dist:ds[hash32(seed+'|distance')%ds.length],going:['良','稍重','重','不良'][hash32(seed+'|going')%4]};
}
function hash32(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function entries(raw,r){const all=[];for(const [uid,p] of Object.entries(raw||{})){if(!R.id(uid)||!p||!Number.isInteger(p.joinedAt)||p.joinedAt<(r.kind==='special'?r.end-SPECIAL:r.end-10000)||p.joinedAt>=deadline(r))continue;
 const seen=new Set();for(const k of ['0','1','2']){const v=p.slots?.[k];try{if(!v||!R.id(v.horseId)||v.horseId.length>80||seen.has(v.horseId)||typeof v.snapshot!=='string'||v.snapshot.length>4500)continue;
 const h={ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,class:r.class,cp:v.cp,rp:v.rp,revision:0,snapshot:JSON.parse(v.snapshot)};
 const e=R.createEntry(uid,v.horseId,h,{style:v.style,jockey:v.jockey},p.joinedAt);seen.add(v.horseId);all.push({...e,horseId:uid+'_'+v.horseId,localId:v.horseId,slot:+k,trainerName:R.cleanName(p.trainerName)});
 }catch{}}
 }return all.sort((a,b)=>a.registeredAt-b.registeredAt||(a.uid<b.uid?-1:a.uid>b.uid?1:0)||a.slot-b.slot)}
function select(all,special){return [...all].sort((a,b)=>special?b.rp-a.rp||a.registeredAt-b.registeredAt||(a.uid<b.uid?-1:a.uid>b.uid?1:0)||a.slot-b.slot:a.slot-b.slot||a.registeredAt-b.registeredAt||(a.uid<b.uid?-1:a.uid>b.uid?1:0)).slice(0,18)}
const people=all=>new Set(all.map(e=>e.uid)).size;
const eligible=all=>all.length>=6&&people(select(all,false))>=2;
const roster=all=>all.map(e=>({uid:e.uid,horseId:e.horseId,localId:e.localId,name:e.snapshot.name,rp:e.rp,style:e.style,jockey:e.jockey,trainerName:e.trainerName}));
function cutoff(r,room){return r.kind==='special'?r.end:Math.min(deadline(r),room?.close?.at||deadline(r))}
function openView(r,room,all,uid,now){const list=select(all,r.kind==='special'),at=cutoff(r,room);return{id:r.id,kind:r.kind,class:r.class,condition:condition(r),status:'open',registrationCount:all.length,playerCount:people(all),closeAt:at,waiting:r.kind==='ordinary'&&!room?.close,serverNow:now,roster:roster(list),own:roster(all.filter(e=>e.uid===uid)),inCut:list.some(e=>e.uid===uid),selected:null}}
const sym=v=>Math.sign(v)*Math.round(Math.abs(v));
function results(all,order,special){const b=all.length<=8?8:all.length<=12?12:18,v=R.BASE[b],mult=R.TP_MULT;
 return order.map((o,i)=>{const e=all.find(x=>x.horseId===o.horseId&&x.uid===o.uid),k=R.CLASSES.indexOf(e.class),x=i*(b-1)/(all.length-1),j=Math.floor(x),f=x-j,interp=a=>a[j]+(a[Math.min(j+1,a.length-1)]-a[j])*f;
 const others=all.filter(a=>a.uid!==e.uid),expected=others.reduce((s,a)=>s+1/(1+10**((a.rp-e.rp)/400)),0)/others.length,cp=sym(interp(v.cp)),rp=sym((interp(v.rp)+v.rp[0]*(.5-expected))*(special?1.2:1)),tp=Math.round((v.tp[i]||0)*mult[k]*(special?1.5:1));
 let c=k,next=e.cp+cp;if((special&&i===0)||next>=100){if(k<R.CLASSES.length-1){c++;next=50}else next=100}else if(next<=0){if(k>0){c--;next=50}else next=0}
 const nextRp=Math.max(0,Math.min(1000000,e.rp+rp));return{...o,localId:e.localId,trainerName:e.trainerName,cpDelta:cp,rpDelta:nextRp-e.rp,tpDelta:tp,beforeClass:e.class,afterClass:R.CLASSES[c],beforeCp:e.cp,afterCp:next,beforeRp:e.rp,afterRp:nextRp,instantPromotion:special&&i===0&&c>k}
 })}
function frozen(r,room,all,uid){const list=select(all,r.kind==='special'),at=cutoff(r,room),selected=list.some(e=>e.uid===uid),base={...openView(r,room,all,uid,at),waiting:false,selected,startAt:at+START};
 if(!selected||list.length<6||people(list)<2)return {...base,status:'cancelled',reason:!selected?'出走枠外：ポイント変動なし':'6頭・2人に満たないため開催中止。ポイント変動なし',finishAt:at+GRACE};
 base.condition=condition(r,list,at);
 const game=E.simulate(list,base.condition,hash32(r.id+'|'+list.map(e=>e.uid+':'+e.horseId).join('|')),r.kind==='special',1);
 return {...base,status:'running',replay:JSON.stringify({pace:game.pace,frames:game.frames,intervalMs:game.intervalMs,durationMs:game.durationMs,roster:game.roster.map(x=>({...x,skills:list.find(e=>e.horseId===x.horseId)?.snapshot.skills||[]})),photo:V?.photo(game.order,game.durationMs,game)||null}),results:results(list,game.order,r.kind==='special'),finishAt:base.startAt+game.durationMs}
}
function view(f,now){if(f.status==='cancelled')return {...f,serverNow:now};if(now<f.finishAt){const {results,...rest}=f;return {...rest,serverNow:now,status:'running'}}return {...f,serverNow:now,status:'finished'}}
const api={PREFIX,WAIT,SPECIAL,GRACE,START,SURFACES,queueKey,id,parse,path,deadline,specialEnd,condition,hash32,entries,select,eligible,people,cutoff,openView,frozen,view,results};
if(typeof module==='object'&&module.exports)module.exports=api;else root.TSSparkCore=api
})(typeof window==='object'?window:{});
