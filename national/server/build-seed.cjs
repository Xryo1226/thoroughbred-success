'use strict';
// Offline, no credentials and no network. Require exact old public ranking + verified local backups.
const fs=require('node:fs'),A=require('./authority.cjs'),R=require('../functions/rank-core.cjs');
function buildSeed({old,verified,generation,cutoverAt}){
 R.assert(Number.isSafeInteger(generation)&&generation>0&&Number.isSafeInteger(cutoverAt)&&cutoverAt>0,'世代・切替時刻が必要です。');
 R.assert(old&&typeof old==='object'&&verified&&typeof verified==='object','旧サーバー原本と本人確認済み保存が必要です。');
 const out={enabled:false,generation,cutoverAt,accounts:{},horseRanks:{},trainerRanks:{}};
 const trainers=old.trainerRanks||{},horses=Object.values(old.horseRanks||{});
 for(const [uid,t] of Object.entries(trainers)){
  R.assert(A.safeId(uid),'旧UID不正');
  const local=verified[uid];R.assert(local&&local.trainer&&['tp','runs','wins'].every(k=>local.trainer[k]===t[k])&&!local.pending?.length,'旧ランキングと端末実績が一致しません: '+uid);
  const scores=local.ratings||{},rows=horses.filter(h=>h.ownerUid===uid);
  R.assert(rows.length===Object.keys(scores).length&&new Set(rows.map(h=>h.horseId)).size===rows.length,'旧馬成績が不足・重複しています: '+uid);
  for(const h of rows){const v=scores[h.horseId];R.assert(A.safeId(h.horseId)&&v&&['class','rp','runs','wins'].every(k=>h[k]===v[k]),'旧馬成績の照合不一致: '+uid);
   out.horseRanks[uid.length+'_'+uid+'_'+h.horseId]={ownerUid:uid,horseId:h.horseId,name:R.cleanName(h.name),class:v.class,rp:v.rp,runs:v.runs,wins:v.wins}}
  // CP/specialWins are not present in the old public rows: require independently verified local backup.
  const acct={...A.blank(),legacyMigrated:true,ratings:structuredClone(scores),trainer:structuredClone(local.trainer)};
  // Prior result detail stays in the original verified backup; it is not a new-generation settlement receipt.
  A.validateAccount(acct);out.accounts[uid]=acct;out.trainerRanks[uid]={name:R.cleanName(t.name),...acct.trainer};
 }
 R.assert(horses.every(h=>Object.hasOwn(out.accounts,h.ownerUid)),'トレーナー未照合の旧馬成績があります。');
 for(const [uid,a] of Object.entries(verified))if(!Object.hasOwn(out.accounts,uid))R.assert(!a?.trainer?.runs&&!a?.trainer?.tp&&!Object.keys(a?.ratings||{}).length&&!a?.pending?.length&&!a?.settled?.length,'未送信の旧実績があります: '+uid);
 return out;
}
if(require.main===module){const [src,dst]=process.argv.slice(2);if(!src||!dst||src===dst)throw Error('verified-input.json seed-output.json');fs.writeFileSync(dst,JSON.stringify(buildSeed(JSON.parse(fs.readFileSync(src,'utf8'))),null,2)+'\n',{flag:'wx'});console.log('無効状態の移行案だけを作成。Firebaseには接続していません。')}
module.exports={buildSeed};
