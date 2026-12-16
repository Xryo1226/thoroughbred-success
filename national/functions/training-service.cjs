'use strict';
const crypto=require('node:crypto'),core=require('./training-core.cjs'),rank=require('./rank-core.cjs'),proof=require('./horse-proof.cjs');
const PREFIX='tsRankV1';
const value=s=>s.exists?s.data():null;
function rng(seed){let n=0;return ()=>crypto.createHmac('sha256',seed).update(String(n++)).digest().readUInt32BE(0)/4294967296}
// Rebuild the career from immutable server-issued actions before a retirement certificate can be minted.
function verifyHistory(c,docs){
 const rows=docs.map(d=>d.data()).sort((a,b)=>a.sequence-b.sequence);
 rank.assert(rows.length===c.sequence+1,'育成履歴の件数が一致しません');
 let h=null,prev='0'.repeat(64);
 for(let i=0;i<rows.length;i++){
   const {auditHash,...r}=rows[i];
   rank.assert(r.uid===c.uid&&r.careerId===c.id&&r.sequence===i&&r.previousHash===prev&&proof.hash(r)===auditHash&&/^[a-f0-9]{64}$/.test(r.entropy),'育成履歴が一致しません');
   if(i===0){rank.assert(r.action.type==='start','育成開始記録が不正です');h=core.initial(r.action.name,rng(r.entropy))}
   else{rank.assert(r.actionHash===proof.hash(r.action),'育成操作が一致しません');h=core.reduce(h,r.action,rng(r.entropy)).horse}
   rank.assert(proof.hash(h)===r.resultHash,'育成結果が一致しません');prev=auditHash;
 }
 rank.assert(prev===c.auditHash&&proof.hash(h)===proof.hash(c.horse),'育成状態が一致しません');
 return true;
}
function trainingService(db,{authority,devOnly=false,clock=Date.now,seed=()=>crypto.randomBytes(32).toString('hex')}={}){
 const config=db.collection(PREFIX+'Config').doc('main'),careers=db.collection(PREFIX+'Careers'),owners=db.collection(PREFIX+'CareerOwners'),horses=db.collection(PREFIX+'Horses');
 const enable=async()=>{rank.assert(devOnly&&authority&&(await config.get()).data()?.trainingPreview===true,'育成認証は開発中です')};
 const view=c=>c?{id:c.id,sequence:c.sequence,horse:c.horse,status:c.status,lastResult:c.lastResult,rankHorseId:c.rankHorseId||null,mode:'DEV'}:null;
 async function state(uid){await enable();rank.assert(rank.id(uid),'IDが不正です');const o=value(await owners.doc(uid).get());return o?.careerId?view(value(await careers.doc(o.careerId).get())):null}
 async function start(uid,input){
  await enable();core.exact(input,['name','requestId']);rank.assert(rank.id(uid)&&rank.id(input.requestId),'IDが不正です');
  const name=rank.cleanName(input.name),idRef=careers.doc(),owner=owners.doc(uid),entropy=seed();
  return db.runTransaction(async tx=>{
   const now=clock(),o=value(await tx.get(owner)),prev=o?.careerId?value(await tx.get(careers.doc(o.careerId))):null;
   if(o?.startRequestId===input.requestId){rank.assert(prev&&prev.horse.name===name,'同一操作IDの内容が異なります');return view(prev)}
   rank.assert(!prev||prev.status==='retired','育成中の馬がいます');
   rank.assert(!o||now-o.lastStartAt>=1000,'少し待ってからお試しください');
   const horse=core.initial(name,rng(entropy)),entry={uid,careerId:idRef.id,sequence:0,action:{type:'start',name},entropy,resultHash:proof.hash(horse),previousHash:'0'.repeat(64)},auditHash=proof.hash(entry);
   const c={id:idRef.id,uid,horse,sequence:0,status:'active',lastResult:'育成開始',auditHash,createdAt:now,updatedAt:now};
   tx.create(idRef,c);tx.create(idRef.collection('actions').doc('0'),{...entry,auditHash});tx.set(owner,{careerId:idRef.id,startRequestId:input.requestId,lastStartAt:now});return view(c)
  })
 }
 async function apply(uid,input){
  await enable();core.exact(input,['careerId','sequence','requestId','action']);rank.assert(rank.id(uid)&&rank.id(input.careerId)&&rank.id(input.requestId)&&rank.int(input.sequence,0,core.MAX_SEQ-1),'操作IDまたは連番が不正です');core.actionShape(input.action);
  const ref=careers.doc(input.careerId),owner=owners.doc(uid),entropy=seed(),actionHash=proof.hash(input.action);
  return db.runTransaction(async tx=>{
   const c=value(await tx.get(ref)),o=value(await tx.get(owner));rank.assert(c&&c.uid===uid,'所有馬ではありません');
   const logRef=ref.collection('actions').doc(String(input.sequence+1)),old=value(await tx.get(logRef));
   if(old){rank.assert(old.requestId===input.requestId&&old.actionHash===actionHash,'操作順が古いか、同一操作IDの内容が異なります');return view(c)}
   rank.assert(o?.careerId===ref.id&&c.status==='active'&&c.sequence===input.sequence,'育成記録が更新されています');
   const {horse,result}=core.reduce(c.horse,input.action,rng(entropy)),sequence=c.sequence+1;
   const record={uid,careerId:c.id,sequence,requestId:input.requestId,action:input.action,actionHash,entropy,previousHash:c.auditHash,resultHash:proof.hash(horse)},auditHash=proof.hash(record);
   const next={...c,horse,sequence,auditHash,status:horse.retired?'retired':'active',lastResult:result,updatedAt:clock()};
   // Test-only retirement certification. Production has no path to mint verified horses yet.
   if(horse.retired){
     const history=await tx.get(ref.collection('actions').orderBy('sequence','asc'));verifyHistory(c,history.docs);
     const horseId='career_'+ref.id,horseRef=horses.doc(horseId);rank.assert(!(await tx.get(horseRef)).exists,'引退馬がすでに存在します');
     const ranked={ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,class:'C3',cp:rank.DEFAULT_CP,rp:rank.DEFAULT_RP,revision:0,snapshot:core.snapshot(horse)};
     tx.create(horseRef,authority.certifyDev(ranked,horseId,c.id,sequence,auditHash));next.rankHorseId=horseId;
   }
   tx.create(logRef,{...record,auditHash});tx.set(ref,next);return view(next)
  })
 }
 return {state,start,apply}
}
module.exports={trainingService,rng,verifyHistory};
