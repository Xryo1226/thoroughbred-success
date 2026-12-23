'use strict';
// Trusted backend only. No browser write to the authority or protected rooms.
const R=require('../functions/rank-core.cjs'),S=require('../spark2-core.js');
const LEDGER='tsRankAuthority67',ROOMS='tsRankSpark03',LEGACY='tsRankSpark02',PROTOCOL=5;
const assert=R.assert, own=(o,k)=>o!=null&&Object.hasOwn(o,k),copy=x=>structuredClone(x);
const n=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
const defaultHorse=cls=>({class:cls,cp:50,rp:1000,runs:0,wins:0,specialWins:0});
const blank=()=>({revision:0,ratings:{},trainer:{tp:0,runs:0,wins:0},receipts:{},settled:[],last:null,seenResultId:null});
const safeId=s=>R.id(s)&&!['__proto__','constructor','prototype'].includes(s);
function validateAccount(a){
 assert(object(a)&&n(a.revision,0,Number.MAX_SAFE_INTEGER)&&object(a.trainer),'ランキング履歴が破損しています。');
 const t=a.trainer;assert(n(t.runs,0,Number.MAX_SAFE_INTEGER)&&n(t.wins,0,t.runs)&&n(t.tp,0,Math.min(Number.MAX_SAFE_INTEGER,t.runs*243)),'トレーナー履歴が破損しています。');
 for(const [id,h] of Object.entries(a.ratings||{}))assert(safeId(id)&&R.CLASSES.includes(h.class)&&n(h.cp,0,100)&&n(h.rp,0,1000000)&&n(h.runs,0,t.runs)&&n(h.wins,0,h.runs)&&n(h.specialWins,0,h.wins),'馬の履歴が破損しています。');
 return a;
}
function enabled(l,generation){assert(l?.enabled===true&&n(l.generation,1,Number.MAX_SAFE_INTEGER)&&n(l.cutoverAt,1,Number.MAX_SAFE_INTEGER),'全国戦の保護サーバーは準備中です。');if(generation!=null)assert(generation===l.generation,'ランキング更新世代が変更されました。再接続してください。');return l;}
function clientState(a){return {revision:a.revision,ratings:a.ratings||{},trainer:a.trainer,settled:Array.isArray(a.settled)?a.settled:[],last:a.last||null,seenResultId:a.seenResultId??null,pending:[]}}
function initialClass(id){return /^testC2(?:_[0-2])?$/.test(id)?'C2':'C3'}
function applySettlement(root,{uid,generation,revision,r,v,now,name}){
 enabled(root,generation);const parsed=S.parse(r?.id);assert(safeId(uid)&&r?.id===v?.id&&parsed&&r.end===parsed.end&&r.kind===parsed.kind&&r.end>=root.cutoverAt,'未対応のレース世代です。');
 const a=validateAccount(root.accounts?.[uid]);if(own(a.receipts,r.id))return {root,duplicate:true};
 assert(a.revision===revision,'古いランキング更新世代です。再接続してください。');
 assert(['finished','cancelled'].includes(v.status)&&n(v.finishAt,0,now),'レース結果が未確定です。');
 const next=copy(root),b=next.accounts[uid];b.ratings??={};b.receipts??={};next.horseRanks??={};next.trainerRanks??={};
 const results=v.status==='finished'?v.results.filter(p=>p.uid===uid):[];
 assert(results.length<=3&&new Set(results.map(p=>p.localId)).size===results.length&&(v.status!=='finished'||results.length>0),'レース出走結果が不正です。');
 for(const p of results){
  assert(safeId(p.localId)&&n(p.place,1,18)&&n(p.tpDelta,0,243)&&R.CLASSES.includes(p.afterClass)&&n(p.afterCp,0,100)&&n(p.afterRp,0,1000000),'確定結果が不正です。');
  const old=b.ratings[p.localId]||defaultHorse(initialClass(p.localId));
  assert(old.class===p.beforeClass&&old.cp===p.beforeCp&&old.rp===p.beforeRp,'登録時成績が現在の確定成績と一致しません。');
  const win=p.place===1?1:0,h={class:p.afterClass,cp:p.afterCp,rp:p.afterRp,runs:old.runs+1,wins:old.wins+win,specialWins:old.specialWins+(r.kind==='special'?win:0)};
  b.ratings[p.localId]=h;b.trainer.tp+=p.tpDelta;b.trainer.runs++;b.trainer.wins+=win;
  next.horseRanks[uid.length+'_'+uid+'_'+p.localId]={ownerUid:uid,horseId:p.localId,name:R.cleanName(p.name),class:h.class,rp:h.rp,runs:h.runs,wins:h.wins};
 }
 const {replay,...last}=v;b.last=last;b.settled=[...(Array.isArray(b.settled)?b.settled:[]),r.id].slice(-200);
 b.revision++;b.receipts[r.id]={revision:b.revision,finishAt:v.finishAt,status:v.status};
 if(results.length)next.trainerRanks[uid]={name:R.cleanName(name),...b.trainer};
 validateAccount(b);return {root:next,duplicate:false};
}
// One Admin RTDB transaction includes receipt, scores AND both public projections.
function authority({db,uid,generation,account,clock=Date.now,name}){
 let a=account;
 async function settle(r,v){let fail;const committed=await db.transaction(LEDGER,root=>{try{const out=applySettlement(root,{uid,generation,revision:a.revision,r,v,now:clock(),name:name()});fail=null;return out.root}catch(e){fail=e;return undefined}});
 if(!committed)throw fail||Error('成績の確定に失敗しました。再接続してください。');
 const ledger=enabled(await db.get(LEDGER),generation);a=validateAccount(ledger.accounts[uid]);return clientState(a)}
 async function acknowledge(id){let fail;const ok=await db.transaction(LEDGER,root=>{try{enabled(root,generation);const x=validateAccount(root.accounts?.[uid]);if(x.last?.id!==id)return root;const out=copy(root);out.accounts[uid].seenResultId=id;return out}catch(e){fail=e;return undefined}});
 if(!ok)throw fail||Error('結果確認に失敗しました。');return {ok:true}}
 return {current:()=>clientState(a),settle,acknowledge};
}
async function openAccount(db,uid,generation,localLegacy){
 let l=enabled(await db.get(LEDGER),generation);
 if(own(l.accounts,uid)){const account=validateAccount(l.accounts[uid]);if(localLegacy&&account.legacyMigrated!==true)throw Error('別端末の旧全国戦実績が未照合です。成績を変更せず個別移行してください。');return {generation:l.generation,account};}
 // Never silently create a zero account for an existing old ranking.
 const oldTrainer=await db.get(LEGACY+'/trainerRanks/'+uid),oldHorses=await db.get(LEGACY+'/horseRanks');
 if(oldTrainer||Object.values(oldHorses||{}).some(h=>h?.ownerUid===uid)||localLegacy)throw Error('旧全国戦の成績があります。運営者による照合・移行が完了するまでランキングは変更しません。');
 const gen=l.generation;
 const ok=await db.transaction(LEDGER,root=>{try{enabled(root,gen)}catch{return undefined}if(own(root.accounts,uid))return root;const x=copy(root);x.accounts??={};x.accounts[uid]=blank();return x});
 assert(ok,'成績領域の作成に失敗しました。');l=enabled(await db.get(LEDGER),gen);return {generation:gen,account:validateAccount(l.accounts[uid])};
}
module.exports={LEDGER,ROOMS,LEGACY,PROTOCOL,blank,validateAccount,enabled,clientState,initialClass,applySettlement,authority,openAccount,safeId};
