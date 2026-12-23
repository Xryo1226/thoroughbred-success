(function(root){
'use strict';
const S=typeof module==='object'&&module.exports?require('./spark2-core.js'):root.TSSparkCore;
const R=typeof module==='object'&&module.exports?require('./functions/rank-core.cjs'):root.TSSparkRank;
const E=typeof module==='object'&&module.exports?require('./functions/race-engine.cjs'):root.TSSparkEngine;
function service({uid,db,clock=Date.now,storage,source,trainerName,authority=null,prefix=S.PREFIX,rankingPrefix=prefix}){
 const P=prefix,lockPath=P+'/active/'+uid,cache=new Map(),assert=R.assert;
 const current=()=>{if(authority)return authority.current();let d;try{d=storage.get()||{}}catch{d={}}return {ratings:d.ratings||{},trainer:d.trainer||{tp:0,runs:0,wins:0},settled:d.settled||[],last:d.last||null,seenResultId:Object.prototype.hasOwnProperty.call(d,'seenResultId')?d.seenResultId:d.last?.id||null,pending:d.pending||[]}};
 const save=d=>storage.set(d),roomPath=r=>P+S.path(r).slice(S.PREFIX.length),own=r=>roomPath(r)+'/players/'+uid;
 const name=()=>R.cleanName(typeof trainerName==='function'?trainerName():trainerName);
 function horses(){const d=current();return source().map(h=>({...h,...(d.ratings[h.id]||{class:h.class||'C3',cp:50,rp:1000,runs:0,wins:0,specialWins:0})})).filter(h=>{try{R.validateHorse({...h,ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,revision:0},uid);return true}catch{return false}})}
 async function release(r){for(let i=0;i<3;i++){let err;try{await db.transaction(lockPath,x=>x==null||x.id===r.id?null:undefined)}catch(e){err=e}const x=await db.get(lockPath);if(!x||x.id!==r.id)return;if(i===2)throw err||Error('参加ロックの解除に失敗しました')}}
 async function publish(){if(authority)return;const d=current();if(!d.pending.length)return;try{await db.set(P+'/trainerRanks/'+uid,{name:name(),...d.trainer});for(const p of d.pending){const h=d.ratings[p.localId];if(h)await db.set(P+'/horseRanks/'+uid+'_'+p.localId,{ownerUid:uid,horseId:p.localId,name:p.name,class:h.class,rp:h.rp,runs:h.runs,wins:h.wins})}const latest=current();latest.pending=latest.pending.filter(x=>!d.pending.some(p=>p.raceId===x.raceId&&p.localId===x.localId));save(latest)}catch{}}
 async function settle(r,v){if(authority){await authority.settle(r,v);await release(r).catch(()=>{});return v}let d=current();if(!d.settled.includes(r.id)){for(const p of v.results?.filter(x=>x.uid===uid)||[]){const old=d.ratings[p.localId]||{},win=p.place===1?1:0;d.ratings[p.localId]={class:p.afterClass,cp:p.afterCp,rp:p.afterRp,runs:(old.runs||0)+1,wins:(old.wins||0)+win,specialWins:(old.specialWins||0)+(r.kind==='special'?win:0)};d.trainer.tp+=p.tpDelta;d.trainer.runs++;d.trainer.wins+=win;d.pending.push({raceId:r.id,localId:p.localId,name:p.name})}const {replay,...last}=v;d.last=last;d.settled=[...d.settled,r.id].slice(-200);save(d)}await release(r).catch(()=>{});await publish();return v}
 async function maybeClose(r,room,all){if(r.kind!=='ordinary'||!S.eligible(all)||clock()>=S.cutoff(r,room))return room;
 const full=all.length>=18;if(room.close&&!full)return room;
 const at=Math.min(S.deadline(r),Math.floor(clock())+(full?800:30000));if(room.close&&room.close.at<=at)return room;
 const proof=Object.fromEntries(S.select(all,false).slice(0,full?18:6).map((e,i)=>[i,{uid:e.uid,slot:String(e.slot),key:e.uid+'~'+e.slot}]));
 try{await db.transaction(roomPath(r)+'/close',x=>x&&(!full||x.at<=at)?undefined:{at,proof})}catch{}return await db.get(roomPath(r))||room
 }
 async function race(id){const r=S.parse(id);assert(r,'レースIDが不正です');const d=current();if(!authority&&d.last?.id===id&&d.settled.includes(id)){await release(r).catch(()=>{});return {...d.last,serverNow:clock()}}
 let room=await db.get(roomPath(r))||{},all=S.entries(room.players,r);assert(all.some(e=>e.uid===uid),'このレースへの登録がありません');room=await maybeClose(r,room,all);all=S.entries(room.players,r);
 const now=clock();if(now<S.cutoff(r,room)+S.GRACE)return S.openView(r,room,all,uid,now);
 let f=cache.get(id);if(!f){f=S.frozen(r,room,all,uid);cache.set(id,f);if(cache.size>4)cache.delete(cache.keys().next().value)}const v=S.view(f,now);return ['finished','cancelled'].includes(v.status)?settle(r,v):v
 }
 async function state(){const now=clock(),lock=await db.get(lockPath);let active=null;if(lock?.id){const r=S.parse(lock.id);if(r){if(await db.get(own(r)))active=await race(r.id);else await release(r).catch(()=>{})}}
 const d=current();if(active&&['finished','cancelled'].includes(active.status)&&active.id===d.seenResultId)active=null;if(!active&&d.last&&d.last.id!==d.seenResultId)active={...d.last,serverNow:now};await publish();const sp=S.specialEnd(now);return{serverNow:now,horses:horses(),trainer:current().trainer,active,lastResult:d.last,special:R.CLASSES.slice(1).flatMap(cls=>S.SURFACES.map(surface=>({id:S.id('special',cls,sp,surface),class:cls,surface,condition:{surface},openAt:sp-S.SPECIAL,closeAt:sp}))),jockeys:E.jockeyNames}}
 async function lobby(cls,surface){const p=P+'/lobbies/'+S.queueKey(cls,surface);for(let i=0;i<5;i++){const old=await db.get(p),now=clock();if(old){const r=S.parse(S.id('ordinary',cls,old,surface));if(r){const room=await db.get(roomPath(r));if(now+200<S.cutoff(r,room))return r}}
 const stamp=Math.max(Math.floor(now),Number(old||0)+1);try{await db.transaction(p,x=>x===old||x==null?stamp:undefined)}catch{}}
 throw Error('募集枠が更新されました。もう一度お試しください')}
 async function join(choice){const picks=choice.horses;assert(Array.isArray(picks)&&picks.length>=1&&picks.length<=3&&new Set(picks.map(x=>x.horseId)).size===picks.length,'出走馬は重複なしで1〜3頭選んでください');
 const list=horses(),selected=picks.map(p=>{const h=list.find(x=>x.id===p.horseId);assert(h,'出走馬が見つかりません');return {h,p}}),cls=selected[0].h.class;assert(selected.every(x=>x.h.class===cls),'同じクラスの馬のみ登録できます');
 const surface=choice.surface;assert(S.SURFACES.includes(surface),'芝またはダートを選んでください');
 try{await db.get(P+'/rounds/ordinary/'+S.queueKey(cls,surface)+'/0000000000000')}catch(e){if(/permission|denied/i.test(String(e?.message||e)))throw Error('新しい芝・ダート別のFirebaseルールを公開してから出走登録してください');throw e}
 const r=choice.specialId?S.parse(choice.specialId):await lobby(cls,surface);assert(r&&r.class===cls&&r.surface===surface&&(!choice.specialId||r.kind==='special'&&r.end===S.specialEnd(clock())),'レースが更新されました');
 const lock={id:r.id,kind:r.kind,class:S.queueKey(cls,surface),end:r.end,releaseAt:S.deadline(r)+120000};let claimed=false;
 for(let i=0;i<3&&!claimed;i++){claimed=await db.transaction(lockPath,x=>!x||(!authority&&x.releaseAt<=clock())?lock:undefined);if(claimed)break;const old=await db.get(lockPath);if(!old)continue;const prev=S.parse(old.id);if(!prev)break;if(await db.get(own(prev))&&!current().settled.includes(prev.id)){if(old.id===r.id)return race(r.id);throw Error('すでに別のレースに登録しています')}await release(prev)}
 assert(claimed,'参加ロックを取得できませんでした');
 const slots=Object.fromEntries(selected.map(({h,p},i)=>{const e=R.createEntry(uid,h.id,{...h,ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,revision:0},p,clock());return[i,{horseId:h.id,cp:e.cp,rp:e.rp,style:e.style,jockey:e.jockey,snapshot:JSON.stringify(e.snapshot)}]}));
 try{await db.set(own(r),{joinedAt:db.timestamp(),trainerName:name(),slots})}catch(e){await release(r).catch(()=>{});throw e}return race(r.id)
 }
 async function leave(id){const r=S.parse(id);assert(r,'レースIDが不正です');const room=await db.get(roomPath(r));assert(clock()<S.cutoff(r,room),'出走確定後は取り消せません');const lock=await db.get(lockPath);assert(lock?.id===id,'登録がありません');await db.remove(own(r));await release(r);return {ok:true}}
 async function leaderboard(type){assert(['horse','trainer'].includes(type),'ランキング種別が不正です');let key=type==='horse'?'rp':'tp';const rows=Object.entries(await db.top(rankingPrefix+(type==='horse'?'/horseRanks':'/trainerRanks'),key,50)||{}).map(([id,h])=>({id,...h})).sort((a,b)=>b[key]-a[key]||(a.id<b.id?-1:1)).slice(0,50).map((x,i)=>({...x,rank:i+1}));if(type==='trainer')return rows;
 const names=await db.top(rankingPrefix+'/trainerRanks','tp',50).catch(()=>null)||{};
 const missing=[...new Set(rows.map(x=>x.ownerUid).filter(x=>R.id(x)&&!names[x]?.name))];
 for(let i=0;i<missing.length;i+=8)await Promise.all(missing.slice(i,i+8).map(async owner=>{const n=await db.get(rankingPrefix+'/trainerRanks/'+owner+'/name').catch(()=>null);if(typeof n==='string')names[owner]={name:n}}));
 return rows.map(x=>({...x,trainerName:typeof names[x.ownerUid]?.name==='string'?names[x.ownerUid].name:''}))}
 function acknowledge(id){if(authority)return authority.acknowledge(id);const d=current();if(d.last?.id===id){d.seenResultId=id;save(d)}return {ok:true}}
 return {call(op,d={}){if(op==='AcknowledgeResult')return acknowledge(d.raceId);db.check();switch(op){case 'State':return state();case 'Join':return join(d);case 'Leave':return leave(d.raceId);case 'Race':return race(d.raceId);case 'Leaderboard':return leaderboard(d.type);default:throw Error('未対応の操作です')}}}
}
if(typeof module==='object'&&module.exports)module.exports={service};else root.TSSparkService={service}
})(typeof window==='object'?window:{});
