/* Never deploy automatically. Merge only into an export of CURRENT live RTDB rules. */
'use strict';
const fs=require('node:fs'),fragment=require('./rules.fragment.json');
function merge(input){if(!input||!input.rules||typeof input.rules!=='object'||Array.isArray(input.rules))throw Error('現在のRTDBルール全体を入力してください。');
 for(const key of ['.read','.write'])if(Object.hasOwn(input.rules,key)&&input.rules[key]!==false&&input.rules[key]!=='false')throw Error('ルートに許可ルールがあります。下位ルールでは取り消せないため手動監査が必要です。');
 if(Object.keys(input.rules).some(k=>k.startsWith('$')))throw Error('ルートのワイルドカードルールを事前に監査してください。');
 if(Object.hasOwn(input.rules,'tsCloudSave1'))throw Error('保存用ルールが既に存在します。上書きせず差分を確認してください。');
 return {...input,rules:{...input.rules,...fragment}}}
module.exports={merge};
if(require.main===module){try{const [src,dest]=process.argv.slice(2);if(!src||!dest||src===dest)throw Error('node cloud-save/merge-rules.cjs current.json proposed.json');const r=require('./merge-free-rules.cjs').mergeFree(JSON.parse(fs.readFileSync(src,'utf8')));fs.writeFileSync(dest,JSON.stringify(r,null,2)+'\n',{flag:'wx'});console.log('作成のみ。Firebaseへの反映は行っていません。')}catch(e){console.error(e.message);process.exitCode=1}}
