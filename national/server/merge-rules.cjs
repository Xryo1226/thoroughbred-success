'use strict';
const fs=require('node:fs');
function merge(input){
 if(!input||!input.rules||typeof input.rules!=='object'||Array.isArray(input.rules))throw Error('現行ルール全体が必要です。');
 const rules=structuredClone(input.rules);
 for(const k of ['.read','.write'])if(Object.hasOwn(rules,k)&&![false,'false'].includes(rules[k]))throw Error('ルート上位許可があるため安全に遮断できません。');
 if(Object.keys(rules).some(k=>k.startsWith('$')))throw Error('ルートワイルドカードは要監査です。');
 for(const k of ['tsRankAuthority67','tsRankSpark03']){const deny={'.read':false,'.write':false};if(Object.hasOwn(rules,k)&&JSON.stringify(rules[k])!==JSON.stringify(deny))throw Error(k+' の既存定義を上書きしません。');rules[k]=deny;}
 const old=rules.tsRankSpark02;if(!old||typeof old!=='object')throw Error('既存全国戦ルールが必要です。');
 if(Object.hasOwn(old,'.write')&&![false,'false'].includes(old['.write']))throw Error('旧全国戦の親書込許可を事前に監査してください。');
 if(Object.keys(old).some(k=>k.startsWith('$')))throw Error('旧全国戦のワイルドカードは要監査です。');
 for(const k of ['trainerRanks','horseRanks']){
  if(!old[k]||typeof old[k]!=='object')throw Error('旧ランキングの定義が不足しています。');
  // Keep existing reads/index/validation; remove every descendant write grant.
  function freeze(o){if(!o||typeof o!=='object')return;for(const [key,v] of Object.entries(o)){if(key==='.write')o[key]=false;else freeze(v)}}
  freeze(old[k]);old[k]['.write']=false;
 }
 return {...input,rules};
}
if(require.main===module){const [src,dst]=process.argv.slice(2);if(!src||!dst||src===dst)throw Error('current.json proposed.json');fs.writeFileSync(dst,JSON.stringify(merge(JSON.parse(fs.readFileSync(src,'utf8'))),null,2)+'\n',{flag:'wx'});console.log('ファイル作成のみ。デプロイなし。')}
module.exports={merge};
