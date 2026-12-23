/* TS cloud save v1: raw game data only. Never read Firebase credentials. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TSCloudCore=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const ROOT='thoroughbred-success-1', META='ts-cloud-sync1', JOURNAL='ts-cloud-journal1', LOCK='ts-cloud-game1', MAX=1500000;
const COMMON=new Set(['ts-trainer-name26','ts-registration-confirmed28','ts-representative41','ts-profile-style49','ts-rank-spark-name']);
const RANK=/^ts-rank-spark0[12]-([A-Za-z0-9_-]{1,128})$/;
const validUid=uid=>typeof uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(uid);
function allowed(k,uid,all=false){if(typeof k!=='string')return false;if(k===ROOT||k.startsWith(ROOT+'-')||COMMON.has(k))return true;const m=RANK.exec(k);return !!m&&(all||m[1]===uid)}
function canonical(map){const out=Object.create(null);for(const k of Object.keys(map).sort())out[k]=map[k];return JSON.stringify({schema:1,keys:out})}
function capture(storage,uid,all=false){const out=Object.create(null);for(let i=0;i<storage.length;i++){const k=storage.key(i);if(allowed(k,uid,all)){const v=storage.getItem(k);if(v!==null)out[k]=v}}return out}
function rawKeys(map,uid,all=false){if(!map||typeof map!=='object'||Array.isArray(map))throw Error('保存データの形式が不正です。');const out=Object.create(null);for(const [k,v] of Object.entries(map)){if(!allowed(k,uid,all)||typeof v!=='string')throw Error('対象外の保存項目があります。');out[k]=v}return out}
function filter(map,uid){const out=Object.create(null);for(const [k,v] of Object.entries(map))if(allowed(k,uid))out[k]=v;return out}
function payload(map,uid){const data=canonical(rawKeys(map,uid));if(data.length>MAX)throw Error('クラウド保存容量を超えています。端末データはそのままです。');parse(data,uid);return data}
function parse(data,uid,max=MAX){if(typeof data!=='string'||data.length>max)throw Error('クラウド保存データのサイズまたは形式が不正です。');const p=JSON.parse(data);if(p?.schema!==1)throw Error('未対応の保存形式です。');const keys=rawKeys(p.keys,uid);
 let d,w;try{d=JSON.parse(keys[ROOT]);w=JSON.parse(keys[ROOT+'-world'])}catch{throw Error('育成データまたはワールドデータが読み取れません。')}
 if(!d||!Array.isArray(d.archive)||!Object.hasOwn(d,'s')||(d.s!==null&&(!d.s||!Array.isArray(d.s.stats)||!Array.isArray(d.s.history)||!Array.isArray(d.s.xp)))||!w||!Array.isArray(w.horses))throw Error('育成データの構造が不正です。');
 for(const [k,v] of Object.entries(keys))if(k===ROOT+'-collection104'||k===ROOT+'-daily105'||k===ROOT+'-pending106'||k===ROOT+'-practice105'||k===ROOT+'-legend11010'||k===ROOT+'-dream064'||k===ROOT+'-audio'||k==='ts-profile-style49'||RANK.test(k)){try{JSON.parse(v)}catch{throw Error('保存項目 '+k+' が壊れています。')}}
 return keys;
}
function applyMap(storage,map,uid,all=false){const desired=rawKeys(map,uid,all),before=capture(storage,uid,all);for(const k of Object.keys(before))if(!Object.hasOwn(desired,k))storage.removeItem(k);for(const [k,v] of Object.entries(desired))if(storage.getItem(k)!==v)storage.setItem(k,v);if(canonical(capture(storage,uid,all))!==canonical(desired))throw Error('保存の読み戻し確認に失敗しました。')}
function summary(map){let d={},w={};try{d=JSON.parse(map[ROOT]||'{}')||{};w=JSON.parse(map[ROOT+'-world']||'{}')||{}}catch{}return {name:map['ts-trainer-name26']||'未登録',horse:d.s?.name||'なし',archive:Array.isArray(d.archive)?d.archive.length:0,cash:d.wallet110?.cash??null,gems:d.wallet110?.hg??null,year:w.year??null,week:w.week??null}}
function meaningful(map){const s=summary(map);return s.name!=='未登録'||s.horse!=='なし'||s.archive>0||Object.keys(map).some(k=>RANK.test(k))}
function readHead(head,uid){if(head===null)return null;if(!head||!Number.isSafeInteger(head.revision)||head.revision<1||!Number.isFinite(head.updatedAt))throw Error('クラウド側の保存履歴が不正です。');parse(head.payload,uid);
 if(head.revision>1){if(!head.previous||head.previous.revision!==head.revision-1||!Number.isFinite(head.previous.updatedAt))throw Error('クラウドの直前履歴を確認できません。');parse(head.previous.payload,uid)}
 return head}
function nextHead(current,expected,payloadValue,stamp){const revision=current?.revision||0;if(revision!==expected)return undefined;const out={revision:revision+1,payload:payloadValue,updatedAt:stamp};if(current)out.previous={revision:current.revision,payload:current.payload,updatedAt:current.updatedAt};return out}
function meta(storage){try{const m=JSON.parse(storage.getItem(META));return validUid(m?.uid)&&Number.isSafeInteger(m.revision)&&m.revision>0&&/^[a-f0-9]{64}$/.test(m.hash)?m:null}catch{return null}}
function metaRaw(uid,revision,hash){if(!validUid(uid)||!Number.isSafeInteger(revision)||revision<1||!/^[a-f0-9]{64}$/.test(hash))throw Error('同期情報が不正です。');return JSON.stringify({uid,revision,hash})}
function setMeta(storage,value){if(value===null)storage.removeItem(META);else storage.setItem(META,value);if(storage.getItem(META)!==value)throw Error('同期情報の保存を確認できません。')}
function recoveryDirection(record,currentUid){if(currentUid===record.fromUid)return 'rollback';if(record.fromUid!==record.toUid&&currentUid===record.toUid)return 'finish';throw Error('ログイン先を確認できないため、復旧を停止しました。')}
async function sha(data){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
return {ROOT,META,JOURNAL,LOCK,MAX,validUid,allowed,canonical,capture,rawKeys,filter,payload,parse,applyMap,summary,meaningful,readHead,nextHead,meta,metaRaw,setMeta,recoveryDirection,sha};
});
