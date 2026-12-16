'use strict';
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {onSchedule}=require('firebase-functions/v2/scheduler');
const {service}=require('./rank-service.cjs');
initializeApp();
const rank=service(getFirestore());
const options={region:'asia-northeast1',minInstances:0,maxInstances:5,timeoutSeconds:60,enforceAppCheck:process.env.FUNCTIONS_EMULATOR!=='true'};
function callable(fn){return onCall(options,async request=>{
 if(!request.auth?.uid)throw new HttpsError('unauthenticated','ログインしてください');
 try{return await fn(request.auth.uid,request.data||{})}
 catch(e){const msg=String(e?.message||'');if(/[ぁ-んァ-ン一-龥]/.test(msg)&&msg.length<180)throw new HttpsError('failed-precondition',msg);console.error('rank error',msg.slice(0,200));throw new HttpsError('internal','通信エラーが発生しました')}
})}
exports.tsRankState=callable(uid=>rank.state(uid));
exports.tsRankJoin=callable((uid,d)=>rank.join(uid,d));
exports.tsRankLeave=callable((uid,d)=>rank.leave(uid,d.raceId));
exports.tsRankRace=callable((uid,d)=>rank.getRace(uid,d.raceId));
exports.tsRankLeaderboard=callable((uid,d)=>rank.leaderboard(d.type));
exports.tsRankTick=onSchedule({schedule:'every 1 minutes',region:'asia-northeast1',timeZone:'Asia/Tokyo',maxInstances:1,timeoutSeconds:120},()=>rank.tick());
