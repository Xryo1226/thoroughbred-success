'use strict';
const {courses,styles,jockeyNames,allowedSkills}=require('./race-engine.cjs');
const CLASSES=Object.freeze(['C3','C2','C1','B2','B1','A2','A1']);
const BASE={
  8:{cp:[25,15,8,2,-2,-8,-15,-25],rp:[24,16,8,3,-3,-8,-16,-24],tp:[24,12,8,4,2]},
  12:{cp:[30,20,12,8,4,1,-1,-4,-8,-12,-20,-30],rp:[32,23,16,10,5,2,-2,-5,-10,-16,-23,-32],tp:[36,18,12,6,3]},
  18:{cp:[40,25,18,12,8,5,3,1,0,0,-1,-3,-5,-8,-12,-18,-25,-40],rp:[40,30,25,20,16,12,8,4,0,0,-4,-8,-12,-16,-20,-25,-30,-40],tp:[54,27,18,9,5]}
};
const TP_MULT=[1,1.2,1.4,1.7,2,2.5,3];
const GONG=['良','稍重','重','不良'];
const ROUND_MS=120000;
const DEFAULT_RP=1000,DEFAULT_CP=50;
function assert(ok,message){if(!ok)throw new Error(message)}
function int(v,min,max){return Number.isInteger(v)&&v>=min&&v<=max}
function id(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)}
function cleanName(v){assert(typeof v==='string'&&v.trim().length>0&&v.length<=40&&!/[\x00-\x1f\x7f]/.test(v),'名前が不正です');return v.trim()}
function validateCondition(c){assert(c&&Object.hasOwn(courses,c.venue)&&Object.hasOwn(courses[c.venue],c.surface)&&courses[c.venue][c.surface].includes(c.dist)&&GONG.includes(c.going),'レース条件が不正です');return {venue:c.venue,surface:c.surface,dist:c.dist,going:c.going}}
function validateHorse(h,uid){
  assert(h&&h.ownerUid===uid&&h.provenance==='server-v1'&&h.retired===true&&h.eligible===true,'サーバー認証済み引退馬のみ出走できます');
  assert(CLASSES.includes(h.class)&&int(h.cp,0,100)&&int(h.rp,0,1000000)&&int(h.revision,0,Number.MAX_SAFE_INTEGER),'競走馬データが不正です');
  const p=h.snapshot;
  assert(p&&Array.isArray(p.stats)&&p.stats.length===6&&p.stats.every(v=>int(v,1,150)),'能力データが不正です');
  assert(int(p.dist,800,4000)&&['芝','ダート','万能'].includes(p.surface)&&styles.includes(p.style)&&int(p.surfaceAdapt45,0,4)&&int(p.adapt,0,10)&&int(p.mastery,0,100),'適性データが不正です');
  assert(Array.isArray(p.skills)&&p.skills.length<=64&&new Set(p.skills).size===p.skills.length&&p.skills.every(k=>allowedSkills.includes(k)),'特殊能力が不正です');
  const combos={};for(const [k,v] of Object.entries(p.combos||{})){assert(/^\d+$/.test(k)&&int(+k,0,jockeyNames.length-1)&&int(v,0,100),'騎手データが不正です');combos[k]=v}
  return {name:cleanName(p.name),stats:p.stats.slice(),dist:p.dist,surface:p.surface,style:p.style,surfaceAdapt45:p.surfaceAdapt45,adapt:p.adapt,mastery:p.mastery,skills:p.skills.slice(),combos};
}
function createEntry(uid,horseId,h,choice,now){
  assert(id(uid)&&id(horseId),'IDが不正です');
  assert(choice&&styles.includes(choice.style)&&int(choice.jockey,0,jockeyNames.length-1),'作戦・騎手が不正です');
  return {uid,horseId,snapshot:validateHorse(h,uid),class:h.class,cp:h.cp,rp:h.rp,revision:h.revision,style:choice.style,jockey:choice.jockey,registeredAt:now};
}
function bracket(n){assert(int(n,0,18),'頭数が不正です');return n<7?0:n<=8?8:n<=12?12:18}
function symmetricRound(v){return Math.sign(v)*Math.round(Math.abs(v))}
function interpolated(values,n,place){assert(int(place,1,n)&&n>=7,'着順が不正です');const x=(place-1)*(values.length-1)/(n-1),i=Math.floor(x),j=Math.min(values.length-1,i+1);return values[i]+(values[j]-values[i])*(x-i)}
function expected(rp,others){return others.reduce((s,v)=>s+1/(1+10**((v-rp)/400)),0)/others.length}
function pointChange(entry,all,place,special=false){
  const n=all.length,b=bracket(n);assert(b,'開催中止のためポイントなし');
  const v=BASE[b],k=CLASSES.indexOf(entry.class);
  assert(k>=0&&all.every(e=>e.class===entry.class),'クラス不一致');
  const cp=symmetricRound(interpolated(v.cp,n,place));
  const e=expected(entry.rp,all.filter(x=>x.uid!==entry.uid).map(x=>x.rp));
  const rp=symmetricRound((interpolated(v.rp,n,place)+v.rp[0]*(.5-e))*(special?1.2:1));
  const tp=Math.round((v.tp[place-1]||0)*TP_MULT[k]*(special?1.5:1));
  let nextClass=k,nextCp=entry.cp+cp;
  if((special&&place===1)||nextCp>=100){if(k<CLASSES.length-1){nextClass++;nextCp=DEFAULT_CP}else nextCp=100}
  else if(nextCp<=0){if(k>0){nextClass--;nextCp=DEFAULT_CP}else nextCp=0}
  const nextRp=Math.max(0,Math.min(1000000,entry.rp+rp));
  return {cpDelta:cp,rpDelta:nextRp-entry.rp,tpDelta:tp,beforeClass:entry.class,afterClass:CLASSES[nextClass],beforeCp:entry.cp,afterCp:nextCp,beforeRp:entry.rp,afterRp:nextRp,instantPromotion:special&&place===1&&nextClass>k};
}
function specialSelection(entries){return [...entries].sort((a,b)=>b.rp-a.rp||(a.uid>b.uid?-1:a.uid<b.uid?1:0)).slice(0,18)}
function slot(now){return Math.floor(now/ROUND_MS)}
// Preliminary course schedule. No grade labels or invented classes.
function conditionsFor(className,window){const i=CLASSES.indexOf(className);assert(i>=0&&int(window,0,Number.MAX_SAFE_INTEGER),'開催枠が不正です');const c=Object.entries(courses).flatMap(([venue,ss])=>Object.entries(ss).flatMap(([surface,ds])=>ds.map(dist=>({venue,surface,dist}))));const index=(window*17+i*31)%c.length;return {...c[index],going:GONG[(window+i)%GONG.length]}}
function results(entries,order,special){
  assert(bracket(entries.length)&&order.length===entries.length,'着順件数が不正です');
  const ids=new Set(entries.map(e=>e.uid)),hids=new Set(entries.map(e=>e.horseId));assert(ids.size===entries.length&&hids.size===entries.length,'同一参加者または馬の重複');
  const seen=new Set();return order.map((r,i)=>{const e=entries.find(x=>x.uid===r.uid&&x.horseId===r.horseId);assert(e&&!seen.has(r.uid)&&r.place===i+1,'着順データが不正です');seen.add(r.uid);return {...r,...pointChange(e,entries,i+1,special)}});
}
module.exports={CLASSES,BASE,TP_MULT,ROUND_MS,DEFAULT_RP,DEFAULT_CP,assert,int,id,cleanName,bracket,validateHorse,validateCondition,createEntry,pointChange,specialSelection,slot,conditionsFor,results};
