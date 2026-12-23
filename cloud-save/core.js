/* TS cloud save v1: raw game data only. Never read Firebase credentials. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TSCloudCore=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const ROOT='thoroughbred-success-1', META='ts-cloud-sync1', JOURNAL='ts-cloud-journal1', LOCK='ts-cloud-game1', MAX=1500000;
const ACTIVE='ts-cloud-protected67-active', PREFIX='ts-cloud-protected67:', INITIAL='ts-cloud-initialBackup1', BOOT='ts-cloud-boot67';
const REP='ts-representative41',REP_ACTION='ts-representative-action67';
const COMMON=new Set(['ts-trainer-name26','ts-registration-confirmed28',REP,REP_ACTION,'ts-profile-style49','ts-rank-spark-name']);
const RANK=/^ts-rank-spark0[12]-([A-Za-z0-9_-]{1,128})$/;
const validUid=uid=>typeof uid==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(uid);
function allowed(k,uid,all=false){if(typeof k!=='string')return false;if(k===ROOT||k.startsWith(ROOT+'-')||COMMON.has(k))return true;const m=RANK.exec(k);return !!m&&(all||m[1]===uid)}
const control=k=>[META,JOURNAL,INITIAL,BOOT].includes(k);
const generationId=id=>typeof id==='string'&&/^\d+-[a-f0-9-]{36}$/.test(id);
function namespace(raw,id=raw.getItem(ACTIVE),stage=false){
 if(!generationId(id)||(!stage&&raw.getItem(ACTIVE)!==id))throw Error('保護領域を確認できません。');
 const prefix=PREFIX+id+':',keys=()=>{const out=[];for(let i=0;i<raw.length;i++){const k=raw.key(i);if(k?.startsWith(prefix))out.push(k.slice(prefix.length))}return out};
 const guard=k=>{if(!allowed(k,null,true)&&!control(k))throw Error('保存対象外の項目です。');if(!stage&&raw.getItem(ACTIVE)!==id)throw Error('保護領域が変更されました。保存を停止しました。')};
 return {id,prefix,get length(){return keys().length},key:i=>keys()[i]??null,getItem:k=>raw.getItem(prefix+k),setItem(k,v){guard(k);raw.setItem(prefix+k,v)},removeItem(k){guard(k);raw.removeItem(prefix+k)}};
}
function readStorage(raw){const id=raw.getItem(ACTIVE);if(id!==null)return namespace(raw,id);return {get length(){return raw.length},key:i=>raw.key(i),getItem:k=>raw.getItem(k),setItem(){throw Error('保護領域未確認')},removeItem(){throw Error('保護領域未確認')}}}
function hasOrphan(raw){for(let i=0;i<raw.length;i++)if(raw.key(i)?.startsWith(PREFIX))return true;return false}
function logicalEvent(storage,k){return storage?.prefix&&k?.startsWith(storage.prefix)?k.slice(storage.prefix.length):k}
function canonical(map){const out=Object.create(null);for(const k of Object.keys(map).sort())out[k]=map[k];return JSON.stringify({schema:1,keys:out})}
function capture(storage,uid,all=false){const out=Object.create(null);for(let i=0;i<storage.length;i++){const k=storage.key(i);if(allowed(k,uid,all)){const v=storage.getItem(k);if(v!==null)out[k]=v}}return out}
function rawKeys(map,uid,all=false){if(!map||typeof map!=='object'||Array.isArray(map))throw Error('保存データの形式が不正です。');const out=Object.create(null);for(const [k,v] of Object.entries(map)){if(!allowed(k,uid,all)||typeof v!=='string')throw Error('対象外の保存項目があります。');out[k]=v}return out}
function filter(map,uid){const out=Object.create(null);for(const [k,v] of Object.entries(map))if(allowed(k,uid))out[k]=v;return out}
// v2 manifest: every slot is present or explicitly absent. v1 was never released.
const SUFFIX=['world','collection104','daily105','pending106','practice105','legend11010','dream064','audio','tutorial-v16',...Array.from({length:6},(_,i)=>'seen-'+(i+3))];
const slots=uid=>[ROOT,...SUFFIX.map(x=>ROOT+'-'+x),...COMMON,...(validUid(uid)?['ts-rank-spark01-'+uid,'ts-rank-spark02-'+uid]:[])].sort();
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string';
// Defense in depth: imported strings (including unknown nested legacy fields) cannot contain raw HTML,
// quotes, entity or JS escape syntax. Originals are always preserved/exportable, never rewritten.
// Display text is also escaped where rendered; do not treat this check as a general HTML sanitizer.
// Bare ampersands in legacy names (A&B) are ordinary text, not markup.
const safeText=x=>str(x)&&!/[<>"'\x60\\\u0000-\u001f\u007f]/.test(x)&&!/&(?:#|(?:lt|gt|quot|apos|amp)(?:;|\b)|[a-z][a-z0-9]+;)/i.test(x);
function safeTree(x,depth=0){if(depth>80)return false;if(str(x))return safeText(x);if(x===null||bool(x))return true;if(typeof x==='number')return Number.isFinite(x);if(Array.isArray(x))return x.every(v=>safeTree(v,depth+1));return obj(x)&&Object.entries(x).every(([k,v])=>safeText(k)&&!['__proto__','constructor','prototype'].includes(k)&&safeTree(v,depth+1))}
const oneOf=(...values)=>v=>values.includes(v);
const sex=oneOf('牡','牝'),surface=oneOf('芝','ダート','万能'),style=oneOf('逃げ','先行','差し','追込'),growth=oneOf('超早熟','早熟','普通','晩成','超晩成');
const coat=oneOf('鹿毛','黒鹿毛','青鹿毛','青毛','栗毛','栃栗毛','芦毛','白毛');
const idText=x=>str(x)&&/^[A-Za-z0-9_-]{1,80}$/.test(x);

const num=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const int=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const bool=x=>typeof x==='boolean';
const arr=(x,fn,n)=>Array.isArray(x)&&(n===undefined||x.length===n)&&x.every(v=>fn(v));
const opt=(o,k,fn)=>!Object.hasOwn(o,k)||fn(o[k]);
const fields=(o,f)=>obj(o)&&Object.entries(f).every(([k,fn])=>Object.hasOwn(o,k)&&fn(o[k]));
const nonempty=x=>str(x)&&x.length>0;
const stats=x=>arr(x,v=>int(v,1,120),6);
const record=x=>fields(x,{age:v=>int(v,2,9),n:nonempty,rank:v=>int(v,1,100),nr:v=>int(v,1,100)})&&x.rank<=x.nr&&opt(x,'p',num)&&opt(x,'w',v=>int(v,1,48))&&opt(x,'surface',surface)&&opt(x,'style',style)&&opt(x,'grade',oneOf('GI','GII','GIII','L','OP','条件'))&&opt(x,'distance',v=>int(v,800,4000))&&opt(x,'venue',str)&&opt(x,'jockey',str)&&opt(x,'full',v=>arr(v,y=>fields(y,{n:str,num:v=>int(v,1,18),frame:v=>int(v,1,8),rank:v=>int(v,1,18),time:str,gap:str})));
const strings=x=>arr(x,str);
const count=int;
const results=x=>arr(x,record);
const dict=(x,fn)=>obj(x)&&Object.values(x).every(v=>fn(v));
const goldSkills=new Set(['異次元の末脚','無尽蔵の体力','驚異の勝負根性','不屈の闘志','逃走劇','高速巡航','捲りの達人','大舞台の鬼','道悪の鬼','ロケットスタート','自在の脚','砂上の覇者','電光石火','豪脚一閃',...['札幌','函館','福島','新潟','東京','中山','中京','京都','阪神','小倉','大井'].map(x=>x+'巧者')]);
const goldSkill=k=>goldSkills.has(k);
function goldEvent(e,h){return e===null||fields(e,{opts:v=>arr(v,goldSkill)&&v.length>=1&&v.length<=3&&new Set(v).size===v.length,stage:v=>int(v,0,2),due:v=>int(v,1,9*48+52)})&&opt(e,'k',goldSkill)&&opt(e,'runs',count)&&(e.stage===0||e.opts.includes(e.k))&&(e.stage!==2||int(e.runs,0,Array.isArray(h.history)?h.history.length:0));}
function checkStartup(map){for(const k of [ROOT,ROOT+'-practice105']){if(!Object.hasOwn(map,k))continue;const d=JSON.parse(map[k]);if(!obj(d))throw Error('保存データが破損しています。');if(k===ROOT&&Object.hasOwn(d,"archive")&&(!Array.isArray(d.archive)||d.archive.some(h=>!obj(h))))throw Error("引退馬データが破損しています。");const hs=k===ROOT?[d.s,...(Array.isArray(d.archive)?d.archive:[])]:[d.horse];for(const h of hs){if(h==null)continue;if(!obj(h)||!opt(h,'goldEvent066',e=>goldEvent(e,h))||!opt(h,'goldClosed066',v=>arr(v,goldSkill)))throw Error('特殊スキルイベントが破損しています。元データは変更せず停止しました。');}}}
const horseOptional=h=>opt(h,'goldEvent066',e=>goldEvent(e,h))&&opt(h,'goldClosed066',v=>arr(v,goldSkill))&&opt(h,'best',stats)&&opt(h,'skills',strings)&&opt(h,'rivals',v=>dict(v,x=>fields(x,{n:str,w:count,l:count})&&opt(x,'points',count)))&&opt(h,'combos',v=>dict(v,count))&&opt(h,'peakSnapshot',v=>fields(v,{stats,dist:v=>int(v,800,4000),surface,style,adapt:v=>int(v,0,10),mastery:v=>int(v,0,10),skills:strings}))&&opt(h,'enhance47',v=>arr(v,n=>int(n,0,149),6))&&opt(h,'adapt',v=>int(v,0,10))&&opt(h,'mastery',v=>int(v,0,10))&&opt(h,'style',style)&&opt(h,'coat',coat)&&opt(h,'baseSurface45',surface)&&opt(h,'surfaceBoost472',v=>int(v,0,4))&&opt(h,'adaptBoost472',v=>int(v,0,10))&&opt(h,'ending104',oneOf('s','a','b','c','injury','secret'))&&opt(h,'surfaceAdapt45',v=>int(v,0,4));
const horseBase={name:nonempty,age:v=>int(v,2,9),stats,wins:count,gi:count,earn:num,dist:v=>int(v,800,4000),surface,growth,sex};
function retired(h){return fields(h,{...horseBase,runs:count,history:results,reason:str})&&h.wins<=h.runs&&h.gi<=h.wins&&horseOptional(h)&&(!h.enhance47||h.enhance47.every((v,i)=>v+(h.peakSnapshot?.stats||h.best||h.stats)[i]<=150))}
function player(h){return h===null||fields(h,{...horseBase,w:v=>int(v,1,48),caps:stats,xp:v=>arr(v,num,3),history:results,log:strings,skills:strings,energy:v=>num(v,0,200),health:v=>num(v,0,100),mood:v=>int(v,1,5),style,retired:bool,local:bool})&&horseOptional(h)&&opt(h,'energyUp21',v=>int(v,0,20))&&opt(h,'useUp21',v=>int(v,0,10))&&h.energy<=100+5*(h.energyUp21||0)&&h.stats.every((v,i)=>v<=h.caps[i])&&h.gi<=h.wins&&h.wins<=h.history.length&&opt(h,'talent',v=>int(v,0,5))&&opt(h,'peakAge',v=>num(v,0,10))&&opt(h,'decline',v=>num(v,0,10))&&opt(h,'income',num)&&opt(h,'ready',v=>num(v,0,100))&&opt(h,'fatigue',v=>num(v,0,100))&&opt(h,'rights',strings)&&opt(h,'goalPlan107',v=>v===null||fields(v,{name:str,age:v=>int(v,2,9),steps:strings}))&&opt(h,'event',v=>v===null||str(v))&&opt(h,'target',v=>v===null||str(v))}
function npc(h){return fields(h,{id:count,n:nonempty,age:v=>int(v,2,9),sex,surface,dist:v=>int(v,800,4000),style,growth,cap:v=>num(v,1,120),t:v=>int(v,0,5),wins:count,gi:count,earn:num,income:num,runs:count,last:v=>num(v,-1000000),h:results,retired:bool})&&h.wins<=h.runs&&h.gi<=h.wins}
function world(w){return fields(w,{next:count,year:v=>int(v,1),week:v=>int(v,1,48),horses:v=>arr(v,npc)&&v.length>0,news:v=>arr(v,x=>fields(x,{date:str,t:str})),results:v=>arr(v,x=>fields(x,{year:count,n:str,winner:str})),awards:strings})&&w.horses.every(h=>h.id<w.next)&&new Set(w.horses.map(h=>h.id)).size===w.horses.length&&opt(w,'retireQueue114',v=>arr(v,x=>fields(x,{year:count,t:str})))}
const day=x=>str(x)&&(x===''||/^\d{4}-\d{2}-\d{2}$/.test(x));
const itemNames=['carrot','feed','fatigue','care','guide','mood','ticket','book','legend','energyUp','useUp'];
function event(v){return fields(v,{rev:count,materials:x=>arr(x,count,8),stamina:x=>int(x,0,100),anchor:count,lastNow:count,clears:x=>arr(x,y=>arr(y,bool,5),8),last:x=>x===null||fields(x,{type:y=>int(y,0,7),level:y=>int(y,0,4),rank:y=>int(y,1,8),reward:y=>int(y,0,160),name:str,horseIndex:y=>y===null||count(y),double:bool,shown:bool,rows:y=>arr(y,z=>fields(z,{name:str,time:str}))})})}
function wallet(w){return fields(w,{cash:count,earned:count,spent:count,items:v=>fields(v,Object.fromEntries(itemNames.map(k=>[k,count]))),hg:count,encounterTicket:count,cg:bool,careerPrize46:v=>v===null||count(v),login46:v=>fields(v,{day,count,shownDay:day})&&v.shownDay<=v.day,event47:event})}
function rank(v){return fields(v,{ratings:x=>dict(x,y=>fields(y,{class:z=>['C3','C2','C1','B2','B1','A2','A1'].includes(z),cp:v=>int(v,0,100),rp:v=>int(v,0,1000000),runs:count,wins:count,specialWins:count})&&y.specialWins<=y.wins&&y.wins<=y.runs),trainer:x=>fields(x,{tp:count,runs:count,wins:count})&&x.wins<=x.runs&&x.tp<=x.runs*243,settled:strings,last:x=>x===null||fields(x,{id:nonempty})&&opt(x,'results',v=>arr(v,y=>fields(y,{uid:str,name:str,place:count})))&&opt(x,'roster',v=>arr(v,y=>fields(y,{uid:str,name:str}))),pending:x=>arr(x,y=>fields(y,{raceId:str,localId:str,name:str}))})&&opt(v,'seenResultId',x=>x===null||str(x))}
function validate(map,uid){
 const keys=rawKeys(map,uid),known=slots(uid);if(Object.keys(keys).some(k=>!known.includes(k)))throw Error('未対応の保存項目があります。端末データは維持します。');
 const check=(k,fn)=>{let v;try{v=JSON.parse(keys[k]);if(safeTree(v)&&fn(v))return}catch{}throw Error('保存項目が欠損または不正です: '+k)};
 check(ROOT,d=>fields(d,{s:player,archive:v=>arr(v,retired),wallet110:wallet}));check(ROOT+'-world',world);
 for(const k of Object.keys(keys)){if(k===ROOT||k===ROOT+'-world')continue;const x=k.slice(ROOT.length+1);
  if(k==='ts-registration-confirmed28'||x==='tutorial-v16'||x.startsWith('seen-')){if(keys[k]!=='1')throw Error('フラグが不正です: '+k);continue}
  if(k==='ts-profile-style49'){check(k,v=>fields(v,{icon:z=>['default','horse','aoi','mini'].includes(z),comment:str}));continue}
  if(k===REP_ACTION){check(k,v=>fields(v,{state:oneOf('set','cleared'),horse:idText})&&Object.keys(v).every(k=>['state','horse','replaced'].includes(k))&&opt(v,'replaced',x=>arr(x,idText)&&x.length<=64&&new Set(x).size===x.length));continue}
  if(COMMON.has(k)){if(!(k===REP?idText(keys[k]):safeText(keys[k])))throw Error('文字列が不正です');continue}
  if(RANK.test(k)){check(k,rank);continue}
  const checks={
   collection104:v=>dict(v,y=>fields(y,{name:str,runs:count,wins:count,gi:count,earn:num,reason:str,best:strings})),
   daily105:v=>Object.keys(v||{}).every(x=>/^\d+$/.test(x))&&dict(v,bool),
   pending106:v=>arr(v,y=>int(y,0,100)),practice105:v=>fields(v,{horse:player,world}),
   legend11010:v=>dict(v,y=>fields(y,{seen:count,wins:count,records:z=>arr(z,q=>fields(q,{horse:str,year:count,age:count,rank:b=>b===null||int(b,1,100),skill:b=>b===null||str(b)}))})),
   dream064:v=>arr(v,y=>fields(y,{surface,dist:v=>int(v,800,4000),venue:str,results:z=>arr(z,q=>fields(q,{name:str,id:b=>str(b)||count(b),num:count,frame:count,style}))})),
   audio:v=>fields(v,{bgm:y=>num(y,0,100),se:y=>num(y,0,100)})
  };if(!checks[x])throw Error('未対応の保存項目: '+k);check(k,checks[x]);
 }
 if(keys[REP_ACTION]){const action=JSON.parse(keys[REP_ACTION]);if(action.state==='cleared'&&Object.hasOwn(keys,REP)||action.state==='set'&&keys[REP]!==action.horse)throw Error('代表馬の削除記録と設定が一致しません。')}
 const main=JSON.parse(keys[ROOT]),practice=keys[ROOT+'-practice105'];if(main.s?.practice&&!practice)throw Error('練習中の退避データが欠損しています。');if(practice&&!main.s?.practice)throw Error('練習退避と育成中のデータが一致しません。');
 return keys;
}
function payload(map,uid,max=MAX){const keys=validate(map,uid),ordered=JSON.parse(canonical(keys)).keys,absent=slots(uid).filter(k=>!Object.hasOwn(keys,k));const data=JSON.stringify({schema:2,version:'1.10.67',uid,keys:ordered,absent});if(data.length>max)throw Error('クラウド保存容量を超えています。端末データはそのままです。');return data}
function parse(data,uid,max=MAX){if(typeof data!=='string'||data.length>max)throw Error('保存データのサイズまたは形式が不正です。');const p=JSON.parse(data);if(p?.schema!==2||p.version!=='1.10.67'||p.uid!==uid)throw Error('未対応の保存形式またはアカウントです。');const keys=validate(p.keys,uid);const expected=slots(uid).filter(k=>!Object.hasOwn(keys,k));if(JSON.stringify(p.absent)!==JSON.stringify(expected)&&!(expected.includes(REP_ACTION)&&JSON.stringify(p.absent)===JSON.stringify(expected.filter(k=>k!==REP_ACTION))))throw Error('保存項目の完全性確認に失敗しました。');return keys}
function fullManifest(map,uid){const keys=rawKeys(map,uid,true);return {present:Object.keys(keys).sort(),absent:slots(uid).filter(k=>!Object.hasOwn(keys,k))}}
function validFullManifest(d,keys){const m=fullManifest(keys,d.uid);return JSON.stringify(d.manifest)===JSON.stringify(m)||m.absent.includes(REP_ACTION)&&JSON.stringify(d.manifest)===JSON.stringify({...m,absent:m.absent.filter(k=>k!==REP_ACTION)})}
async function verifyFull(d){const keys=rawKeys(d.keys,d.uid,true);if(d.format!=='ts-full-backup2'||!validFullManifest(d,keys)||d.digest!==await sha(JSON.stringify({uid:d.uid,manifest:d.manifest,keys:JSON.parse(canonical(keys)).keys})))throw Error('バックアップファイルの完全性を確認できません。');return keys}
function unboundInitial(d,entry,marker,history,uid){if(d?.uid!==null||!entry||entry.id!==marker||d.sourceId!==marker||entry.kind!=='local')throw Error('このブラウザの初回保護記録を確認できません。');const saved=JSON.parse(entry.body),all=rawKeys(d.keys,uid,true);if(saved.uid!==null||canonical(saved.keys)!==canonical(all))throw Error('初回保護記録とファイルが一致しません。');if(history.some(x=>x.kind==='journal'&&x.at>=entry.at&&(()=>{const r=JSON.parse(x.body);return r.fromUid!==r.toUid})()))throw Error('初回保護後にアカウントが変更されています。');if(Object.keys(all).some(k=>RANK.test(k)&&!allowed(k,uid)))throw Error('別UIDのランキングを含む初回バックアップです。');return validate(filter(all,uid),uid)}
function explicitDeletes(before,target){
 try{const action=JSON.parse(target[REP_ACTION]||'null');return action?.state==='cleared'&&idText(action.horse)&&(before[REP]===action.horse||Array.isArray(action.replaced)&&action.replaced.includes(before[REP]))&&!Object.hasOwn(target,REP)?[REP]:[]}catch{return []}
}
// Record only an operation actually made in the game. No generic deletion API.
function setRepresentative(storage,id){
 const old=storage.getItem(REP),priorAction=storage.getItem(REP_ACTION);
 if(id!==null&&!idText(id))throw Error('代表馬IDが不正です。');
 if(id===null&&!old)return;
 // Retain explicitly replaced IDs so A -> B -> clear before the next sync can also clear A.
 let prior;try{prior=JSON.parse(priorAction||'null')}catch{}
 const validPrior=prior&&(prior.state==='set'&&prior.horse===old||prior.state==='cleared'&&old===null);
 const replaced=[...new Set([...(validPrior&&Array.isArray(prior.replaced)?prior.replaced.filter(idText):[]),...(validPrior&&prior.state==='cleared'?[prior.horse]:[]),...(old&&old!==id?[old]:[])])].slice(-64);
 const action=JSON.stringify({...id===null?{state:'cleared',horse:old}:{state:'set',horse:id},...(replaced.some(x=>x!==(id===null?old:id))?{replaced}: {})});
 if(id===null&&!idText(old))throw Error('代表馬IDが不正です。元の設定を保護します。');
 try{storage.setItem(REP_ACTION,action);if(id===null)storage.removeItem(REP);else storage.setItem(REP,id);
 if(storage.getItem(REP_ACTION)!==action||storage.getItem(REP)!==id)throw Error('代表馬の設定を確認できません。');
 }catch(e){try{if(priorAction===null)storage.removeItem(REP_ACTION);else storage.setItem(REP_ACTION,priorAction);if(old===null)storage.removeItem(REP);else storage.setItem(REP,old)}catch{}throw e}
}
function startupComplete(map){
 const main=map[ROOT],worldRaw=map[ROOT+'-world'];
 if(main==null||worldRaw==null)throw Error('主保存またはワールドが欠損しています。新規初期化せず、セーブ管理から復旧してください。');
 let d,w;try{d=JSON.parse(main);w=JSON.parse(worldRaw)}catch{throw Error('主保存が破損しています。復旧してください。')}
 if(!obj(d)||!Object.hasOwn(d,'s')||!Array.isArray(d.archive)||!wallet(d.wallet110)||!obj(w)||!Array.isArray(w.horses)||!w.horses.length||w.horses.some(h=>!obj(h)))throw Error('主保存が不完全です。初期化せず復旧してください。');
 checkStartup(map);return true;
}
function legacyBranchTarget(before,legacy,uid){
 const all=rawKeys(legacy,uid,true),target=Object.create(null);
 for(const [k,v] of Object.entries(all))if(!RANK.test(k))target[k]=v;
 for(const [k,v] of Object.entries(before))if(RANK.test(k)&&allowed(k,uid))target[k]=v;
 return validate(target,uid);
}
function restorePlan(before,target,fromUid,toUid,{partial=false,explicitDeletes:confirmed=[],legacyBranch=false}={}){
 if(!Array.isArray(confirmed)||confirmed.some(k=>k!==REP)||new Set(confirmed).size!==confirmed.length)throw Error('許可されていない削除項目です。');
 const proved=explicitDeletes(before,target);if(confirmed.some(k=>!proved.includes(k)))throw Error('明示的な解除記録を確認できません。');const cleared=new Set(confirmed);
 const desired=validate(target,toUid),remove=[];
 if(legacyBranch&&(fromUid!==toUid||partial||!validUid(toUid)||Object.entries(desired).some(([k,v])=>RANK.test(k)&&before[k]!==v)))throw Error('旧版復元でランキング変更は禁止です。');
 for(const k of Object.keys(before)){if(!allowed(k,toUid)||Object.hasOwn(desired,k))continue;
 // Unknown or existing target-UID progress cannot be discarded, even if a manifest claims absence.
 if(legacyBranch&&slots(toUid).includes(k)&&!RANK.test(k)&&k!==ROOT&&k!==ROOT+'-world'){remove.push(k);continue}
 if(fromUid===toUid&&!partial&&cleared.has(k)&&k===REP){remove.push(k);continue}
 if(!slots(toUid).includes(k)||RANK.test(k)||fromUid===toUid||partial)throw Error('既存項目が復元データにありません: '+k+'。元データは保持します。');
 remove.push(k);
 }return {desired,remove};
}
function applyMap(storage,map,uid,all=false,remove=[]){const desired=rawKeys(map,uid,all);for(const k of remove)if(!allowed(k,uid,all)||Object.hasOwn(desired,k))throw Error('削除対象が不正です。');for(const [k,v] of Object.entries(desired))if(storage.getItem(k)!==v)storage.setItem(k,v);for(const k of remove)storage.removeItem(k);for(const [k,v] of Object.entries(desired))if(storage.getItem(k)!==v)throw Error('保存の読み戻し確認に失敗しました。');for(const k of remove)if(storage.getItem(k)!==null)throw Error('削除の確認に失敗しました。')}
function summary(map){let d={},w={};try{d=JSON.parse(map[ROOT]||'{}')||{};w=JSON.parse(map[ROOT+'-world']||'{}')||{}}catch{}return {name:map['ts-trainer-name26']||'未登録',horse:d.s?.name||'なし',archive:Array.isArray(d.archive)?d.archive.length:0,cash:d.wallet110?.cash??null,gems:d.wallet110?.hg??null,year:w.year??null,week:w.week??null}}
function meaningful(map){
 try{const d=JSON.parse(map[ROOT]||'null'),w=JSON.parse(map[ROOT+'-world']||'null');if(d){if(!wallet(d.wallet110)||!Array.isArray(d.archive)||d.s!==null||d.archive.length)return true;const x=d.wallet110,e=x.event47;if(x.cash!==100||x.earned||x.spent||x.hg||x.encounterTicket||x.cg||x.careerPrize46||x.login46.count||Object.values(x.items).some(Boolean)||e.materials.some(Boolean)||e.clears.some(r=>r.some(Boolean))||e.last||e.stamina!==100)return true}if(w&&(!world(w)||w.year!==1||w.week!==21||w.news.length||w.results.length||w.awards.length||w.horses.some(h=>h.runs)))return true;
 for(const [k,v] of Object.entries(map)){if([ROOT,ROOT+'-world','ts-trainer-name26','ts-registration-confirmed28','ts-rank-spark-name',ROOT+'-audio'].includes(k))continue;if(RANK.test(k))return true;if([ROOT+'-collection104',ROOT+'-daily105',ROOT+'-pending106',ROOT+'-legend11010',ROOT+'-dream064'].includes(k)){const x=JSON.parse(v);if(!x||typeof x!=='object'||Object.keys(x).length)return true;continue}return true}return false
 }catch{return true}
}
function readHead(head,uid){if(head===null)return null;if(!head||!Number.isSafeInteger(head.revision)||head.revision<1||!Number.isFinite(head.updatedAt))throw Error('クラウド側の保存履歴が不正です。');parse(head.payload,uid);const out={revision:head.revision,payload:head.payload,updatedAt:head.updatedAt};
 if(head.revision>1||Object.hasOwn(head,'previous')){try{const p=head.previous;if(!p||p.revision!==head.revision-1||!Number.isFinite(p.updatedAt))throw Error();parse(p.payload,uid);out.previous=p}catch{out.previous=null;out.previousInvalid=true;out.previousRaw=head.previous??null}}return out}
function nextHead(current,expected,payloadValue,stamp){const revision=current?.revision||0;if(revision!==expected)return undefined;const out={revision:revision+1,payload:payloadValue,updatedAt:stamp};if(current)out.previous={revision:current.revision,payload:current.payload,updatedAt:current.updatedAt};return out}
function meta(storage){try{const m=JSON.parse(storage.getItem(META));return validUid(m?.uid)&&Number.isSafeInteger(m.revision)&&m.revision>0&&/^[a-f0-9]{64}$/.test(m.hash)?m:null}catch{return null}}
function metaRaw(uid,revision,hash){if(!validUid(uid)||!Number.isSafeInteger(revision)||revision<1||!/^[a-f0-9]{64}$/.test(hash))throw Error('同期情報が不正です。');return JSON.stringify({uid,revision,hash})}
function setMeta(storage,value){if(value===null)storage.removeItem(META);else storage.setItem(META,value);if(storage.getItem(META)!==value)throw Error('同期情報の保存を確認できません。')}
function recoveryDirection(record,currentUid){if(!validUid(currentUid)&&currentUid!==null)throw Error('認証未確認のため復旧を停止しました。');if(currentUid===record.fromUid)return 'rollback';if(record.fromUid!==record.toUid&&currentUid===record.toUid)return 'finish';throw Error('ログイン先を確認できないため、復旧を停止しました。')}
async function sha(data){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
return {apiVersion:5,ACTIVE,PREFIX,INITIAL,BOOT,startupComplete,legacyBranchTarget,namespace,readStorage,hasOrphan,logicalEvent,checkStartup,ROOT,META,JOURNAL,LOCK,MAX,REP,REP_ACTION,explicitDeletes,setRepresentative,validUid,allowed,canonical,capture,rawKeys,filter,payload,parse,validate,slots,fullManifest,verifyFull,unboundInitial,restorePlan,applyMap,summary,meaningful,readHead,nextHead,meta,metaRaw,setMeta,recoveryDirection,sha};
});
