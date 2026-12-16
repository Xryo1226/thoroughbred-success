'use strict';
// A server-side authenticity boundary. No signature key or mint endpoint in the browser.
const crypto=require('node:crypto');
const {validateHorse,assert,id}=require('./rank-core.cjs');
const canonical=v=>v===null||typeof v!=='object'?JSON.stringify(v):Array.isArray(v)?'['+v.map(canonical).join(',')+']':'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';
const hash=v=>crypto.createHash('sha256').update(canonical(v)).digest('hex');
const RULESET='ts-training-preview-v1';
function authority(secret,{allowDev=false}={}){
 assert(typeof secret==='string'&&Buffer.byteLength(secret)>=32,'サーバー認証鍵が未設定です');
 function body(h,horseId,proof){
  assert(id(horseId)&&id(h.ownerUid),'競走馬IDが不正です');
  // Use the exact immutable snapshot (including every raw property), not a client hash.
  validateHorse(h,h.ownerUid);
  assert(proof&&typeof proof.careerId==='string'&&id(proof.careerId)&&Number.isInteger(proof.sequence)&&proof.sequence>=0&&/^[a-f0-9]{64}$/.test(proof.auditHash),'育成証明が不正です');
  return {domain:'TS-national-horse-v1',horseId,ownerUid:h.ownerUid,snapshot:h.snapshot,mode:proof.mode,ruleset:proof.ruleset,careerId:proof.careerId,sequence:proof.sequence,auditHash:proof.auditHash};
 }
 const mac=v=>crypto.createHmac('sha256',secret).update(canonical(v)).digest('hex');
 function certifyDev(h,horseId,careerId,sequence,auditHash){
  // There is deliberately NO production minting path before full training parity.
  assert(allowDev,'開発用の馬は正式登録できません');
  const proof={mode:'dev',ruleset:RULESET,careerId,sequence,auditHash};
  return {...h,proof:{...proof,signature:mac(body(h,horseId,proof))}};
 }
 function verify(h,horseId,uid){
  validateHorse(h,uid);
  const p=h.proof;
  assert(p&&(p.mode==='official'||(allowDev&&p.mode==='dev'&&p.ruleset===RULESET)),'正式な育成証明がありません');
  // An official ruleset must be explicitly approved in a later version. Fail closed now.
  assert(p.mode==='dev'&&allowDev,'正式育成方式は未承認です');
  assert(typeof p.signature==='string'&&/^[a-f0-9]{64}$/.test(p.signature),'育成証明が不正です');
  const expected=mac(body(h,horseId,p));
  assert(crypto.timingSafeEqual(Buffer.from(p.signature,'hex'),Buffer.from(expected,'hex')),'育成証明が一致しません');
  return true;
 }
 return {certifyDev,verify};
}
module.exports={authority,canonical,hash,RULESET};
