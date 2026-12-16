'use strict';
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {defineSecret}=require('firebase-functions/params');
const {service}=require('./rank-service.cjs');
const {authority}=require('./horse-proof.cjs');
initializeApp();
const proofKey=defineSecret('TS_RANK_PROOF_SECRET');
const options={region:'asia-northeast1',minInstances:0,maxInstances:5,timeoutSeconds:60,enforceAppCheck:process.env.FUNCTIONS_EMULATOR!=='true',secrets:[proofKey]};
function rank(){const auth=authority(proofKey.value(),{allowDev:false});return service(getFirestore(),{verifyHorse:auth.verify})}
function callable(fn){return onCall(options,async request=>{
 if(!request.auth?.uid)throw new HttpsError('unauthenticated','ログインしてください');
 try{return await fn(rank(),request.auth.uid,request.data||{})}
 catch(e){const msg=String(e?.message||'');if(/[ぁ-んァ-ン一-龥]/.test(msg)&&msg.length<180)throw new HttpsError('failed-precondition',msg);console.error('rank error',msg.slice(0,200));throw new HttpsError('internal','通信エラーが発生しました')}
})}
exports.tsRankState=callable((r,uid)=>r.state(uid));
exports.tsRankJoin=callable((r,uid,d)=>r.join(uid,d));
exports.tsRankLeave=callable((r,uid,d)=>r.leave(uid,d.raceId));
exports.tsRankRace=callable((r,uid,d)=>r.getRace(uid,d.raceId));
exports.tsRankLeaderboard=callable((r,uid,d)=>r.leaderboard(d.type));
exports.tsRankTick=onSchedule({schedule:'every 1 minutes',region:'asia-northeast1',timeZone:'Asia/Tokyo',maxInstances:1,timeoutSeconds:120,secrets:[proofKey]},()=>rank().tick());
// No production training-preview callables or production certificate minting.
