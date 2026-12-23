'use strict';
// Offline candidate only. Keep all previous cloud-save and legacy-write protections.
const fs=require('node:fs'),{mergeFree}=require('./merge-free-rules.cjs');
function mergeBlaze(input){
 const out=mergeFree(input),r=out.rules,proof=r.tsCloudSave1.$uid.anonymousTransferCheck;
 const old=" && !root.child('tsRankAuthority67').exists() && !root.child('tsRankSpark03').exists()";
 if(!proof['.read'].endsWith(old))throw Error('既存保護判定の構造を確認してください。');
 // Absence proof for THIS UID only: new accounts (including blank ones), projections
 // or participation locks must never be discarded by an anonymous account switch.
 const paths=['tsRankAuthority67/accounts','tsRankAuthority67/trainerRanks','tsRankSpark03/active'];
 proof['.read']=proof['.read'].slice(0,-old.length)+paths.map(p=>" && !root.child('"+p+"').child($uid).exists()").join('');
 // Account/receipt/room data remain inaccessible to clients. Only the authenticated
 // user's bounded owner-horse query is permitted, for orphan projection detection.
 r.tsRankAuthority67.horseRanks={'.indexOn':['rp','ownerUid'],'.read':"auth != null && auth.token.firebase.sign_in_provider === 'anonymous' && query.orderByChild === 'ownerUid' && query.equalTo === auth.uid && query.limitToFirst === 1",'.write':false};
 r.tsRankAuthority67.trainerRanks={'.indexOn':['tp'],'.read':false,'.write':false};
 return out;
}
if(require.main===module){try{const [src,dst]=process.argv.slice(2);if(!src||!dst||src===dst)throw Error('node cloud-save/merge-blaze-rules.cjs current.json proposed-blaze.json');fs.writeFileSync(dst,JSON.stringify(mergeBlaze(JSON.parse(fs.readFileSync(src,'utf8'))),null,2)+'\n',{flag:'wx'});console.log('全国戦統合版の提案のみ生成。本番変更なし。')}catch(e){console.error(e.message);process.exitCode=1}}
module.exports={mergeBlaze};
