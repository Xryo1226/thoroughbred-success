'use strict';
// Isolated deployment candidate only. Never deploy from this repository automatically.
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app'),{getDatabase,ServerValue}=require('firebase-admin/database');
const A=require('./authority.cjs'),R=require('../functions/rank-core.cjs'),{service}=require('../spark2-service.js');
initializeApp();
function transport(database){const ref=p=>database.ref(p);return {check(){},get:async p=>(await ref(p).get()).val(),set:(p,v)=>ref(p).set(v),remove:p=>ref(p).remove(),transaction:async(p,fn)=>(await ref(p).transaction(x=>p===A.LEDGER&&x===null?null:fn(x),undefined,false)).committed,timestamp:()=>ServerValue.TIMESTAMP,top:async(p,k,n)=>(await ref(p).orderByChild(k).limitToLast(n).get()).val()}}
const operations=new Set(['State','Join','Leave','Race','Leaderboard','AcknowledgeResult']);
function sourceOf(rows,uid){if(!Array.isArray(rows)||rows.length>206)throw Error('出走馬一覧が不正です。');const seen=new Set();
 return rows.map(h=>{if(!A.safeId(h?.id)||seen.has(h.id))throw Error('馬IDが不正です。');seen.add(h.id);const cls=A.initialClass(h.id),snapshot=R.validateHorse({ownerUid:uid,provenance:'server-v1',eligible:true,retired:true,class:cls,cp:50,rp:1000,revision:0,snapshot:h.snapshot},uid);return {id:h.id,class:cls,snapshot}})}
// The browser supplies ONLY race selection, name and existing candidate horse snapshots, never a result or rank update.
exports.tsRank67=onCall({region:'asia-northeast1',timeoutSeconds:60,maxInstances:5},async request=>{
 if(!request.auth?.uid)throw new HttpsError('unauthenticated','認証が必要です。');
 const uid=request.auth.uid,d=request.data;
 if(!A.safeId(uid)||d?.protocol!==A.PROTOCOL||(!operations.has(d.op)&&d.op!=='HasProgress'))throw new HttpsError('failed-precondition','ゲームを最新版に更新してください。');
 if(!['State','HasProgress'].includes(d.op)&&!Number.isSafeInteger(d.generation))throw new HttpsError('failed-precondition','ランキング世代を確認できません。');
 try{
  const db=transport(getDatabase());if(d.op==='HasProgress'){const root=A.enabled(await db.get(A.LEDGER));const a=root.accounts?.[uid],active=await db.get(A.ROOMS+'/active/'+uid);return {generation:root.generation,result:!!active||!!a&&(!!a.trainer?.runs||Object.keys(a.ratings||{}).length>0||!!Object.keys(a.receipts||{}).length)}}const name=()=>R.cleanName(d.trainerName),source=()=>sourceOf(d.source,uid);name();source();
  const {generation,account}=await A.openAccount(db,uid,d.generation??null,d.legacyProgress===true);
  const a=A.authority({db,uid,generation,account,name});
  const s=service({uid,db,clock:Date.now,source,trainerName:name,authority:a,prefix:A.ROOMS,rankingPrefix:A.LEDGER});
  if(d.op==='Join'){const state=await s.call('State');if(state.active&&['open','running'].includes(state.active.status))throw Error('すでに別のレースに登録しています');}const result=await s.call(d.op,d.choice||{});return {generation,result};
 }catch(e){throw new HttpsError('failed-precondition',String(e?.message||'全国戦の保護処理に失敗しました。'))}
});
