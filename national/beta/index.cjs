'use strict';
// Separate deployable codebase. No official-rank callable or RTDB access.
const {initializeApp}=require('firebase-admin/app');
const {getFirestore}=require('firebase-admin/firestore');
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {betaService,DATABASE}=require('./beta-service.cjs');
initializeApp();
const beta=betaService(getFirestore(DATABASE));
// Lightweight per-instance request throttle; the invite and configured seat limit are the primary beta gate.
const hits=new Map(),WINDOW=10000,LIMIT=20;
function rate(uid){
 const now=Date.now(),old=hits.get(uid);
 if(hits.size>2000)for(const [k,v] of hits)if(now-v.start>WINDOW)hits.delete(k);
 if(hits.size>3000&&!old)throw new HttpsError('resource-exhausted','混雑しています。少し待ってください');
 if(!old||now-old.start>=WINDOW)hits.set(uid,{start:now,n:1});
 else if(++old.n>LIMIT)throw new HttpsError('resource-exhausted','操作が多すぎます。少し待ってください');
}
exports.tsRankBeta=onCall({region:'asia-northeast1',minInstances:0,maxInstances:2,concurrency:10,timeoutSeconds:45,cors:['https://xryo1226.github.io'],enforceAppCheck:false},async request=>{
 if(!request.auth?.uid)throw new HttpsError('unauthenticated','ログインしてください');
 rate(request.auth.uid);
 const {op,data}=request.data||{};
 if(typeof op!=='string'||!data||typeof data!=='object'||Array.isArray(data)||JSON.stringify(request.data).length>20000)throw new HttpsError('invalid-argument','入力データが不正です');
 try{return await beta.dispatch(request.auth.uid,op,data)}
 catch(e){const msg=String(e?.message||'');if(/[ぁ-んァ-ン一-龥]/.test(msg)&&msg.length<180)throw new HttpsError('failed-precondition',msg);console.error('beta',msg.slice(0,200));throw new HttpsError('internal','テストサーバーの通信エラーです。管理者へ確認してください')}
});
