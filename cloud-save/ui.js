(function(){'use strict';
const C=TSCloudCore,V=TSCloudVault,F=TSCloudFirebase,$=id=>document.getElementById(id);
let f=null,busy=false,remote=null,remoteUid=null,alive=true;
addEventListener('pagehide',()=>{alive=false});
function actual(){if(!alive||!f)throw Error('実際の認証状態が確認できません。');return F.mainUid(f)}
function ensure(uid){if(actual()!==uid)throw Error('認証先が変更されました。');}

const raw=localStorage;let local=raw;const readLocal=()=>V.readNamespace?V.readNamespace(raw):Promise.resolve(C.readStorage(raw));
if(C.apiVersion!==6||V.apiVersion!==6)throw Error("セーブ保護機能の版が一致しません。");
function status(s,err=false){$('status').textContent=s;$('status').classList.toggle('err',err)}
function title(map){const d=C.summary(map);return ['トレーナー：'+d.name,'育成馬：'+d.horse,'引退馬：'+d.archive+'頭','所持金：'+(d.cash??'不明'),'ジェム：'+(d.gems??'不明'),'代表馬：'+(map[C.REP]?'設定済み':map[C.REP_ACTION]?'解除済み':'未設定'),'ゲーム内：'+(d.year??'−')+'年 '+(d.week??'−')+'週'].join('\n')}
const current=()=>f?F.mainUid(f):null;
const map=()=>C.capture(local,current(),true);
function repaint(){const u=f?.auth.currentUser;if(remoteUid!==current())remote=null;$('account').textContent=u?(u.isAnonymous?'未登録（匿名IDを保持中）':'登録済み：'+(u.email||'アカウント')):'未ログイン';$('register').disabled=!f||!!u&&!u.isAnonymous;$('login').disabled=!f;$('reset').disabled=!f;$('local').textContent=title(map());$('remote').textContent=remote&&f&&C.validUid(current())?'保存番号 '+remote.revision+(remote.previousInvalid?'（直前履歴に破損あり）':'')+'\n'+new Date(remote.updatedAt).toLocaleString('ja-JP')+'\n'+title(C.parse(remote.payload,current())):'クラウド未保存・または未確認';for(const id of ['refresh','upload','download','previous'])$(id).disabled=!f||!u||u.isAnonymous;$('download').disabled||=!remote;$('previous').disabled||=!remote?.previous;}
async function getF(){if(f)return f;let timer;try{f=await Promise.race([F.connect(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('認証の確認ができません。')),5000)})]);return f}finally{clearTimeout(timer)}}
function credentials(){const email=$('email').value.trim(),password=$('pass').value;if(!email||!password)throw Error('メールアドレスとパスワードを入力してください。');return {email,password}}
function rawFileSave(raw,label){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));a.href=url;a.download='ts-'+label+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
async function fileSave(obj,label){if(obj.format==='ts-full-backup2'){obj.manifest=C.fullManifest(obj.keys,obj.uid);obj.digest=await C.sha(JSON.stringify({uid:obj.uid,manifest:obj.manifest,keys:JSON.parse(C.canonical(obj.keys)).keys}))}const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.href=url;a.download='ts-'+label+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function full(uid,keys,sourceId=null){return {format:'ts-full-backup2',savedAt:new Date().toISOString(),uid,keys,sourceId}}
async function history(){try{const el=$('legacyStatus');if(el)el.textContent=await V.legacyChanged(raw)?'旧版側に別の進行があります。旧版の保存は残っており、新版へ自動統合しません。':'旧版の保存は別領域に保持されています。';const rows=(await V.list()).sort((a,b)=>b.at.localeCompare(a.at));$('history').textContent=rows.length+'件の保護記録（このブラウザ内）';$('backups').replaceChildren();for(const r of rows){if(['boot','idb-active'].includes(r.kind))continue;const b=document.createElement('button');b.textContent=new Date(r.at).toLocaleString('ja-JP')+' ／ '+({boot:'起動保護',local:'端末',journal:'移行前',remote:'クラウド',quarantine:'破損履歴・隔離',staged:'オフライン復元待ち'}[r.kind]||r.kind)+' バックアップを書き出す';b.onclick=async()=>{try{const data=JSON.parse(r.body);if(r.kind==='journal')await fileSave(full(data.fromUid,data.before,r.id),'migration-backup');else if(r.kind==='quarantine')await fileSave(data,'quarantined-history');else if(r.kind==='staged')rawFileSave(data.raw,'pending-restore');else await fileSave(full(data.uid,data.keys,r.id),'backup')}catch(e){status(e.message,true)}};$('backups').append(b);if(r.kind==='staged'){const retry=document.createElement('button');retry.textContent='この復元待ちファイルを確認する';retry.onclick=guard(async()=>{const entry=await V.get(r.id);if(entry?.kind!=='staged')throw Error('復元待ち記録が見つかりません。');await restoreRaw(JSON.parse(entry.body).raw,{allowStage:false})});$('backups').append(retry)}}}catch{$('history').textContent='端末のバックアップ領域を開けません。ファイルの書き出しを利用してください。'}}
function lock(fn){if(!navigator.locks)throw Error('このブラウザは安全な移行用の排他機能に対応していません。元のデータは変更しません。');return navigator.locks.request(C.LOCK,{mode:'exclusive',ifAvailable:true},async l=>{if(!l)throw Error('別のTS競馬の画面が開いています。すべて閉じてからやり直してください。');local=await V.ensureNamespace(raw,current());if(!alive)throw Error("画面が終了しました。");try{return await fn()}finally{await local.flush?.()}})}
function guard(fn,{exclusive=true,recovery=false}={}){return async()=>{if(busy)return;busy=true;const controls=[...document.querySelectorAll('button,input')];controls.forEach(x=>x.disabled=true);$('back').style.pointerEvents='none';status('処理中… この画面を閉じないでください。');
 try{local=await readLocal();const work=async()=>{if(!recovery&&local.getItem(C.JOURNAL))throw Error('まず未完了の移行を復旧してください。');return fn()};await(exclusive?lock(work):work());if($('status').textContent.startsWith('処理中'))status('完了しました。')}catch(e){status((e.message||String(e))+'\n端末データは保護記録から確認できます。',true)}finally{busy=false;controls.forEach(x=>x.disabled=false);$('back').style.pointerEvents='';if(local.getItem(C.JOURNAL)){showRecovery()}else{repaint();history()}}}}
async function backupNow(reason){const uid=actual();const id=await V.backup(local,uid,reason);ensure(uid);return id}
async function read(){const api=await getF();const uid=actual(),h=await F.head(api);ensure(uid);remote=h;remoteUid=uid;repaint();return remote}
async function restoreCloud(h,api,targetUid,signin=null,beforeSwitch=null){const target=C.parse(h.payload,targetUid),before=map(),expected=C.canonical(before),from=actual(),hash=await C.sha(h.payload);if(!confirm('この端末の現在のデータを移行前バックアップに保護した上で、次のクラウドデータを復元します。\n\n'+title(target)+'\n\n現在の端末：\n'+title(before)+'\n\nよろしいですか？')){status('キャンセルしました。');return}
 if(beforeSwitch)await beforeSwitch();
 ensure(from);const next=C.metaRaw(targetUid,h.revision,hash),j=await V.journal(local,from,targetUid,target,next,expected);
 if(beforeSwitch)await beforeSwitch(true);
 ensure(from);if(signin){const u=await api.b.signInWithEmailAndPassword(api.auth,signin.email,signin.password);if(u.user.uid!==targetUid)throw Error('ログインIDが一致しません。');}
 if(current()!==targetUid)throw Error('アカウントが一致しません。');await V.finish(local,j.id,j.record,actual);remote=h;remoteUid=targetUid;status('復元を確認しました。元の端末データもバックアップに残っています。戻るボタンからゲームを起動してください。');
}
$('register').onclick=guard(async()=>{const api=await getF(),{email,password}=credentials();if(password.length<8)throw Error('8文字以上のパスワードを設定してください。');await backupNow('アカウント登録前');const u=await F.upgrade(api,email,password);$('pass').value='';status('アカウントを登録しました。IDを維持しました。続けて初回クラウド保存を行ってください。');remote=null});
$('login').onclick=guard(async()=>{const api=await getF(),cre=credentials(),from=current(),old=api.auth.currentUser;if(old&&!old.isAnonymous&&C.meaningful(map())){const oldHead=await F.head(api),localRaw=C.payload(C.capture(local,from),from);if(!oldHead||oldHead.payload!==localRaw)throw Error('現在のアカウントの進行がクラウドに保存されていません。先に同期してください。');}if(old?.isAnonymous&&C.meaningful(map()))throw Error('この端末には既存の匿名アカウントがあります。別アカウントへ切り替える前に、今のデータで別のメールアドレスを使って登録してください。');
 // A temporary in-memory app verifies the destination and reads its backup before the main auth is changed.
 const bridge=await F.connect('tsCloudBridge1',true);
 try{const result=await bridge.b.signInWithEmailAndPassword(bridge.auth,cre.email,cre.password),uid=result.user.uid,h=await F.head(bridge);if(!h)throw Error('ログイン先にクラウド保存がありません。先に元の端末でクラウド保存してください。');
 const beforeSwitch=old?.isAnonymous&&from!==uid?async(localOnly=false)=>{
  const checkLocal=()=>{ensure(from);const m=map();if(local.getItem(C.BOOT)==='started'||local.getItem(C.BOOT)==='existing')C.startupComplete(m);if(C.meaningful(m)||C.meaningful(C.capture(raw,from,true)))throw Error('現在の匿名IDに端末の進行があります。今のIDを維持して登録してください。')};
  checkLocal();
  if(await V.legacyChanged(raw))throw Error('旧版の変更があります。今のIDを維持して登録してください。');
  for(const row of await V.list()){
   if(row.kind==='local'||row.kind==='remote'){const r=JSON.parse(row.body);if((r.uid===from||r.uid===null)&&C.meaningful(r.keys))throw Error('匿名IDに保護済みの進行があります。今のIDを維持して登録してください。')}
   if(row.kind==='journal'){const r=JSON.parse(row.body);if((r.fromUid===from||r.fromUid===null)&&C.meaningful(r.before))throw Error('匿名IDに移行前の進行があります。今のIDを維持して登録してください。')}
  }
  if(!localOnly)await F.assertEmptyAnonymous(api);
  checkLocal();
 }:null;
 if(beforeSwitch){
  await beforeSwitch();
  if(!confirm('現在の匿名IDには進行・フレンド等の記録が確認されませんでした。切り替えるとこの匿名IDには戻れない場合があります。IDを維持したい場合はキャンセルして登録してください。'))return;
 }
 ensure(from);await restoreCloud(h,api,uid,from===uid?null:cre,beforeSwitch);$('pass').value='';

 }finally{await bridge.b.signOut(bridge.auth).catch(()=>{})}
});
$('reset').onclick=guard(async()=>{const api=await getF(),email=$('email').value.trim();if(!email)throw Error('メールアドレスを入力してください。');await api.b.sendPasswordResetEmail(api.auth,email);status('再設定メールを送信しました。')},{exclusive:false});
$('refresh').onclick=guard(async()=>{await read();status('クラウドの状態を取得しました。')},{exclusive:false});
$('upload').onclick=guard(async()=>{const api=await getF(),uid=F.signed(api),metaBefore=local.getItem(C.META),h=await F.head(api),raw=C.payload(C.capture(local,uid),uid),hash=await C.sha(raw);
 if(h){const before=C.parse(h.payload,uid),target=C.parse(raw,uid);C.restorePlan(before,target,uid,uid,{explicitDeletes:C.explicitDeletes(before,target)})}if(JSON.parse(C.parse(raw,uid)[C.ROOT]).s?.practice)throw Error('練習中はクラウド保存を停止します。練習が終わってから保存してください。');
 const text=h?'クラウドの保存番号 '+h.revision+' を、この端末のデータで更新します。クラウドの直前の内容もバックアップに残ります。\n\nクラウド：\n'+title(C.parse(h.payload,uid)):'この端末のデータを初めてクラウドに保存します。';if(!confirm(text+'\n\nこの端末：\n'+title(C.parse(raw,uid))+'\n\nよろしいですか？')){status('キャンセルしました。');return}
 ensure(uid);await backupNow('クラウド保存前');if(h)await V.add('remote',{uid,keys:C.parse(h.payload,uid),revision:h.revision,reason:'クラウド更新前'});
 if(C.payload(C.capture(local,uid),uid)!==raw)throw Error('端末側の保存内容が変わりました。やり直してください。');
 const guard=()=>alive&&actual()===uid&&!local.getItem(C.JOURNAL)&&local.getItem(C.META)===metaBefore&&C.payload(C.capture(local,uid),uid)===raw;
 if(!guard())throw Error('同期状態が変更されました。');const saved=h?.payload===raw&&!h.previousInvalid?h:await F.write(api,h?.revision||0,raw,{guard,quarantine:raw=>V.add('quarantine',{uid,raw,revision:h?.revision,reason:'直前履歴破損・更新前隔離'})});if(!guard())throw Error('同期状態が変更されました。');remote=saved;remoteUid=uid;C.setMeta(local,C.metaRaw(uid,remote.revision,hash));status('クラウド保存を確認しました。このアカウントで自動同期が有効になりました。');
});
$('download').onclick=guard(async()=>{const api=await getF(),uid=F.signed(api),h=await F.head(api);if(!h)throw Error('クラウド保存がありません。');await restoreCloud(h,api,uid)});
$('previous').onclick=guard(async()=>{const api=await getF(),uid=F.signed(api),h=await F.head(api);if(!h?.previous)throw Error('直前の保存はありません。');await fileSave(full(uid,C.parse(h.previous.payload,uid)),'cloud-previous');status('直前のクラウド保存を書き出しました。')},{exclusive:false});
$('exportLegacy').onclick=guard(async()=>{await fileSave({...full(null,C.capture(raw,null,true)),legacyBranch:true},'legacy-isolated');status('旧版の別保存をそのまま書き出しました。新版へは自動適用しません。')},{exclusive:false});
$('export').onclick=guard(async()=>{await fileSave(full(current(),map()),'full-backup');status('完全バックアップを書き出しました。')},{exclusive:false});
async function restoreRaw(raw,{allowStage=true}={}){
 if(typeof raw!=='string'||raw.length>12000000)throw Error('ファイルが大きすぎるか形式が不正です。');const d=JSON.parse(raw);
 // Validate the full backup's checksum before staging. Original input is preserved exactly.
 if(d?.format==='ts-full-backup2')await C.verifyFull(d);
 try{await getF()}catch(e){if(!allowStage)throw Error('認証を確認できないため復元を保留中です。元データは変更していません。');if(!confirm('認証を確認できません。復元ファイルを端末内の保護領域に保存し、接続回復後に本人確認して復元しますか？ 現在のゲームデータは一切変更しません。')){status('キャンセルしました。');return}await V.add('staged',{raw,reason:'認証未確認・復元保留'});status('復元ファイルを端末内に保護しました。通信回復後、履歴の復元待ちファイルから再確認してください。現在のゲームは変更していません。');return}
 const uid=actual(),before=map();let target;
 if(['ts-full-backup1','ts-full-backup2'].includes(d?.format)){
  const all=d.format==='ts-full-backup2'?await C.verifyFull(d):C.rawKeys(d.keys,uid,true);
  if(d.format==='ts-full-backup2'&&d.uid===null&&d.sourceId===null){
   target=await V.verifyLegacy(window.localStorage,local,uid,all);
   const plan=C.restorePlan(before,target,uid,uid,{legacyBranch:true});
   if(!confirm('同じブラウザの旧版原本・実UIDが一致しました。旧版側の進行を選択しますか？\n全国戦の新版成績は維持し、現在の新版は移行前バックアップに保存します。新版にだけある任意項目は旧版と一致するように取り除きます。\n対象：'+title(target)+'\n現在：'+title(before)+'\n削除対象：'+(plan.remove.join(', ')||'なし')))return;
   ensure(uid);const j=await V.legacyJournal(window.localStorage,local,uid,all,actual,C.canonical(before));await V.finish(local,j.id,j.record,actual);remote=null;status('旧版原本を復元しました。旧版・移行前新版・全国戦の成績は保持され、自動同期は停止しています。');return;
  }
  if(d.uid!==uid||d.uid===null){
   // Unbound restore is only permitted from this browser's exact initial local vault entry.
   const id=d.sourceId,e=id&&await V.get(id);C.unboundInitial(d,e,local.getItem('ts-cloud-initialBackup1'),await V.list(),uid);
   if(!confirm('このブラウザに保存された認証ID不明の初回バックアップを、現在のアカウントで端末内だけに復元します。異なるプレイヤーのデータでないことを確認してください。クラウド送信は停止します。'))return;
  }
  target=C.validate(C.filter(all,uid),uid);
 }else{
  // Legacy transfer files only represented selected keys; do not infer absent keys as deletions.
  if(!d||!Object.hasOwn(d,'s')||!Object.hasOwn(d,'archive')||!Object.hasOwn(d,'world')||!Object.hasOwn(d,'wallet110'))throw Error('旧形式の必須データが不足しています。元のデータは変更しません。');
  if(before[C.ROOT+'-practice105']||d.s?.practice)throw Error('練習中の旧形式ファイルは安全に復元できません。完全バックアップを利用してください。');target={...C.filter(before,uid),[C.ROOT]:JSON.stringify({s:d.s,archive:d.archive,wallet110:d.wallet110}),[C.ROOT+'-world']:JSON.stringify(d.world)};
  for(const [old,suffix] of [['collection104','collection104'],['daily105','daily105'],['legendBook11010','legend11010']])if(Object.hasOwn(d,old)){if(!d[old]||typeof d[old]!=='object'||Array.isArray(d[old]))throw Error('旧形式の図鑑等が破損しています。');const k=C.ROOT+'-'+suffix;target[k]=JSON.stringify({...JSON.parse(target[k]||'{}'),...d[old]});}
  target=C.validate(target,uid);if(!confirm('旧形式の保存ファイルには認証ID情報がありません。現在のプレイヤー本人のファイルであること、未収録項目は現状維持することを確認してください。ランキングは引き継ぎません。'))return;
 }
 C.restorePlan(before,target,uid,uid,{explicitDeletes:C.explicitDeletes(before,target)});
 if(!confirm('現在の端末データは保護記録に保存します。ファイルの内容を復元して自動同期を停止します。\n'+title(target)))return;
 ensure(uid);const j=await V.journal(local,uid,uid,target,null,C.canonical(before));await V.finish(local,j.id,j.record,actual);remote=null;status('ファイルから復元しました。確認後にクラウド保存を再度有効にしてください。');
}
$('restoreFile').onclick=guard(async()=>{const file=$('file').files[0];if(!file)throw Error('バックアップファイルを選択してください。');if(file.size>12000000)throw Error('ファイルが大きすぎます。');await restoreRaw(await file.text())});
function showRecovery(){$('recovery').hidden=false;$('normal').hidden=true;$('back').hidden=true}
$('recover').onclick=guard(async()=>{const e=await V.get(local.getItem(C.JOURNAL));if(!e||e.kind!=='journal')throw Error('移行記録が見つかりません。');const r=JSON.parse(e.body);await getF();const result=await V.recovery(local,actual);status(result==='rollback'?'移行前の端末データを復旧しました。':'ログイン先のデータ移行を完了しました。');$('back').hidden=false;$('recovery').hidden=true;$('normal').hidden=false;remote=null},{recovery:true});
$('recoverLogin').onclick=guard(async()=>{const e=await V.get(local.getItem(C.JOURNAL));if(!e||e.kind!=='journal')throw Error('移行記録が見つかりません。');const r=JSON.parse(e.body),api=await getF(),email=$('recoveryEmail').value.trim(),password=$('recoveryPass').value;if(!email||!password)throw Error('メールアドレスとパスワードを入力してください。');const bridge=await F.connect('tsCloudBridge1',true);try{const tested=await bridge.b.signInWithEmailAndPassword(bridge.auth,email,password);C.recoveryDirection(r,tested.user.uid);if(!alive)throw Error('画面が終了しました。');const signed=await api.b.signInWithEmailAndPassword(api.auth,email,password);if(signed.user.uid!==tested.user.uid)throw Error('ログイン先が一致しません。');$('recoveryPass').value='';status('対象アカウントにログインしました。復旧を実行してください。')}finally{await bridge.b.signOut(bridge.auth).catch(()=>{})}},{recovery:true});
$('exportJournal').onclick=guard(async()=>{const e=await V.get(local.getItem(C.JOURNAL));if(!e)throw Error('復旧記録がありません。');const r=JSON.parse(e.body);await fileSave(full(r.fromUid,r.before),'recovery-before');status('移行前のデータを書き出しました。')},{exclusive:false,recovery:true});
(async()=>{try{local=await readLocal()}catch(e){status(e.message,true);$('normal').hidden=true;history();return}if(local.getItem(C.JOURNAL)){showRecovery();status('復旧が必要です。データが保護されるまでゲームは起動しません。',true);return}$('normal').hidden=false;repaint();history();try{await getF();repaint();status('準備完了。端末のデータを変更せずに確認しました。')}catch{status('Firebaseに接続できません。端末内バックアップは利用できます。',true)}})();
})();
