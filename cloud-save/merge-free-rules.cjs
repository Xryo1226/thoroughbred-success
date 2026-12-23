/* Offline Spark release proposal. Does not deploy or write any Firebase data. */
'use strict';
const fs=require('node:fs'),{merge}=require('./merge-rules.cjs');
const own='auth != null && auth.uid === $uid',anonymous=own+" && auth.token.firebase.sign_in_provider === 'anonymous'";
function node(parent,key){if(!Object.hasOwn(parent,key))parent[key]={};const x=parent[key];if(!x||typeof x!=='object'||Array.isArray(x))throw Error(key+' のルール形状を確認してください。');return x}
function allowRead(x,extra){
 const old=x['.read'];if(old===true||old==='true')return;
 if(old===undefined||old===false||old==='false'){x['.read']=extra;return}
 if(typeof old!=='string')throw Error('既存の読取ルール形式を確認してください。');x['.read']='('+old+') || ('+extra+')';
}
function index(x,k){const v=x['.indexOn'];if(v!==undefined&&typeof v!=='string'&&!Array.isArray(v))throw Error('既存indexOnを確認してください。');x['.indexOn']=[...new Set([...(Array.isArray(v)?v:v?[v]:[]),k])]}
function ownRecords(rules,k){
 const parent=node(rules,k),wild=Object.keys(parent).filter(k=>k.startsWith('$'));
 if(wild.length>1)throw Error(k+' のUIDルールを事前に監査してください。');
 const id=wild[0]||'$uid';allowRead(node(parent,id),'auth != null && auth.uid === '+id);
}
function ownerQuery(x,field){
 allowRead(x,"auth != null && query.orderByChild === '"+field+"' && query.equalTo === auth.uid && query.limitToFirst === 1");index(x,field);
}
function freeze(x){for(const [k,v] of Object.entries(x)){if(k==='.write')x[k]=false;else if(v&&typeof v==='object'&&!Array.isArray(v))freeze(v)}}
function mergeFree(input){
 const out=merge(structuredClone(input)),r=out.rules;
 // All national play is deferred. Keep every ranking/room record and every existing read/validation rule.
 // Freeze old browser writes as well, including cached clients; no stale score can be accepted at cutover.
 for(const key of ['tsRankSpark01','tsRankSpark02']){
  const legacy=node(r,key);if(Object.keys(legacy).some(k=>k.startsWith('$')))throw Error(key+' のワイルドカードは要監査です。');
  freeze(legacy);legacy['.write']=false;ownerQuery(node(legacy,'horseRanks'),'ownerUid');
 }
 // New server must not be running in phase 1; keep its database private and untouched.
 for(const key of ['tsRankAuthority67','tsRankSpark03']){
  const deny={'.read':false,'.write':false};
  if(Object.hasOwn(r,key)&&JSON.stringify(r[key])!==JSON.stringify(deny))throw Error(key+' の既存定義を上書きしません。');
  r[key]=deny;
 }
 ownRecords(r,'profiles26');ownRecords(r,'publicProfiles41');
 const requests=node(r,'friendRequests41');ownerQuery(requests,'from');ownerQuery(requests,'to');
 // A successful null response is a server-evaluated absence proof, never a client-settable flag.
 // Read only with the actual anonymous UID. If the new server has ANY records, require a later
 // release-specific migration: do not assume a disabled/absent callable means no progress.
 const direct=['tsRankSpark01/trainerRanks','tsRankSpark01/active','tsRankSpark02/trainerRanks','tsRankSpark02/active','friends26','matchRecords41','profileStyle49'];
 const empty=direct.map(p=>"!root.child('"+p+"').child($uid).exists()");
 empty.push("!data.parent().child('head').exists()","!data.exists()","!root.child('tsRankAuthority67').exists()","!root.child('tsRankSpark03').exists()");
 r.tsCloudSave1.$uid.anonymousTransferCheck={'.read':[anonymous,...empty].join(' && '),'.write':false};
 return out;
}
if(require.main===module){try{const [src,dst]=process.argv.slice(2);if(!src||!dst||src===dst)throw Error('node cloud-save/merge-free-rules.cjs current.json proposed-free.json');fs.writeFileSync(dst,JSON.stringify(mergeFree(JSON.parse(fs.readFileSync(src,'utf8'))),null,2)+'\n',{flag:'wx'});console.log('無料プラン先行版の提案ファイルのみ作成。デプロイなし。')}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={mergeFree};
