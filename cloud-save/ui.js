(function(){'use strict';
const C=TSCloudCore,V=TSCloudVault,F=TSCloudFirebase,$=id=>document.getElementById(id);
let f=null,busy=false,remote=null;
const local=localStorage;
function status(s,err=false){$('status').textContent=s;$('status').classList.toggle('err',err)}
function title(map){const d=C.summary(map);return ['トレーナー：'+d.name,'育成馬：'+d.horse,'引退馬：'+d.archive+'頭','所持金：'+(d.cash??'不明'),'ジェム：'+(d.gems??'不明'),'ゲーム内：'+(d.year??'−')+'年 '+(d.week??'−')+'週'].join('\n')}
const current=()=>f?F.mainUid(f):null;
const map=()=>C.capture(local,current(),true);
function repaint(){const u=f?.auth.currentUser;$('account').textContent=u?(u.isAnonymous?'未登録（匿名IDを保持中）':'登録済み：'+(u.email||'アカウント')):'未ログイン';$('register').disabled=!f||!!u&&!u.isAnonymous;$('login').disabled=!f;$('reset').disabled=!f;$('local').textContent=title(map());$('remote').textContent=remote?'保存番号 '+remote.revision+'\n'+new Date(remote.updatedAt).toLocaleString('ja-JP')+'\n'+title(C.parse(remote.payload,current())):'クラウド未保存・または未確認';for(const id of ['refresh','upload','download','previous'])$(id).disabled=!f||!u||u.isAnonymous;$('download').disabled||=!remote;$('previous').disabled||=!remote?.previous;}
async function getF(){if(!f)f=await F.connect();return f}
function credentials(){const email=$('email').value.trim(),password=$('pass').value;if(!email||!password)throw Error('メールアドレスとパスワードを入力してください。');return {email,password}}
function fileSave(obj,label){const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(obj)],{type:'application/json'}));a.href=url;a.download='ts-'+label+'-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function full(uid,keys){return {format:'ts-full-backup1',savedAt:new Date().toISOString(),uid,keys}}
async function history(){try{const rows=(await V.list()).sort((a,b)=>b.at.localeCompare(a.at));$('history').textContent=rows.length+'件の保護記録（このブラウザ内）';$('backups').replaceChildren();for(const r of rows){const b=document.createElement('button');b.textContent=new Date(r.at).toLocaleString('ja-JP')+' ／ '+({local:'端末',journal:'移行前',remote:'クラウド'}[r.kind]||r.kind)+' バックアップを書き出す';b.onclick=()=>{const data=JSON.parse(r.body);if(r.kind==='journal')fileSave(full(data.fromUid,data.before),'migration-backup');else fileSave(full(data.uid,data.keys),'backup')};$('backups').append(b)}}catch{$('history').textContent='端末のバックアップ領域を開けません。ファイルの書き出しを利用してください。'}}
function lock(fn){if(!navigator.locks)throw Error('このブラウザは安全な移行用の排他機能に対応していません。元のデータは変更しません。');return navigator.locks.request(C.LOCK,{mode:'exclusive',ifAvailable:true},async l=>{if(!l)throw Error('別のTS競馬の画面が開いています。すべて閉じてからやり直してください。');return fn()})}
function guard(fn,{exclusive=true,recovery=false}={}){return async()=>{if(busy)return;if(!recovery&&local.getItem(C.JOURNAL)){status('まず未完了の移行を復旧してください。',true);return}busy=true;const controls=[...document.querySelectorAll('button,input')];controls.forEach(x=>x.disabled=true);$('back').style.pointerEvents='none';status('処理中… この画面を閉じないでください。');
 try{await(exclusive?lock(fn):fn());if($('status').textContent.startsWith('処理中'))status('完了しました。')}catch(e){status((e.message||String(e))+'\n端末データは保護記録から確認できます。',true)}finally{busy=false;controls.forEach(x=>x.disabled=false);$('back').style.pointerEvents='';if(local.getItem(C.JOURNAL)){showRecovery()}else{repaint();history()}}}}
async function backupNow(reason){return V.backup(local,current(),reason)}
async function read(){const api=await getF();remote=await F.head(api);repaint();return remote}
async function restoreCloud(h,api,targetUid,signin=null){const target=C.parse(h.payload,targetUid),before=map(),expected=C.canonical(before),from=current(),hash=await C.sha(C.canonical(target));if(!confirm('この端末の現在のデータを移行前バックアップに保護した上で、次のクラウドデータを復元します。\n\n'+title(target)+'\n\n現在の端末：\n'+title(before)+'\n\nよろしいですか？')){status('キャンセルしました。');return}
 const next=C.metaRaw(targetUid,h.revision,hash),j=await V.journal(local,from,targetUid,target,next,expected);
 if(signin){const u=await api.b.signInWithEmailAndPassword(api.auth,signin.email,signin.password);if(u.user.uid!==targetUid)throw Error('ログインIDが一致しません。');}
 if(current()!==targetUid)throw Error('アカウントが一致しません。');V.finish(local,j.id,j.record);remote=h;status('復元を確認しました。元の端末データもバックアップに残っています。戻るボタンからゲームを起動してください。');
}
$('register').onclick=guard(async()=>{const api=await getF(),{email,password}=credentials();if(password.length<8)throw Error('8文字以上のパスワードを設定してください。');await backupNow('アカウント登録前');const u=await F.upgrade(api,email,password);$('pass').value='';status('アカウントを登録しました。IDを維持しました。続けて初回クラウド保存を行ってください。');remote=null});
$('login').onclick=guard(async()=>{const api=await getF(),cre=credentials(),from=current(),old=api.auth.currentUser;if(old?.isAnonymous&&C.meaningful(map()))throw Error('この端末には既存の匿名アカウントがあります。別アカウントへ切り替える前に、今のデータで別のメールアドレスを使って登録してください。');
 // A temporary in-memory app verifies the destination and reads its backup before the main auth is changed.
 const bridge=await F.connect('tsCloudBridge1',true);
 try{const result=await bridge.b.signInWithEmailAndPassword(bridge.auth,cre.email,cre.password),uid=result.user.uid,h=await F.head(bridge);if(!h)throw Error('ログイン先にクラウド保存がありません。先に元の端末でクラウド保存してください。');
 if(old?.isAnonymous&&from!==uid){const oldProfile=(await api.c.get(api.c.ref(api.db,'profiles26/'+from))).val();if(oldProfile)throw Error('現在の匿名IDにはプロフィールがあるため、先にアカウント登録が必要です。');}
 await restoreCloud(h,api,uid,from===uid?null:cre);$('pass').value='';
 }finally{await bridge.b.signOut(bridge.auth).catch(()=>{})}
});
$('reset').onclick=guard(async()=>{const api=await getF(),email=$('email').value.trim();if(!email)throw Error('メールアドレスを入力してください。');await api.b.sendPasswordResetEmail(api.auth,email);status('再設定メールを送信しました。')},{exclusive:false});
$('refresh').onclick=guard(async()=>{await read();status('クラウドの状態を取得しました。')},{exclusive:false});
$('upload').onclick=guard(async()=>{const api=await getF(),uid=F.signed(api),h=await F.head(api),raw=C.payload(C.capture(local,uid),uid),hash=await C.sha(raw);
 const text=h?'クラウドの保存番号 '+h.revision+' を、この端末のデータで更新します。クラウドの直前の内容もバックアップに残ります。\n\nクラウド：\n'+title(C.parse(h.payload,uid)):'この端末のデータを初めてクラウドに保存します。';if(!confirm(text+'\n\nこの端末：\n'+title(C.parse(raw,uid))+'\n\nよろしいですか？')){status('キャンセルしました。');return}
 await backupNow('クラウド保存前');if(h)await V.add('remote',{uid,keys:C.parse(h.payload,uid),revision:h.revision,reason:'クラウド更新前'});
 if(C.payload(C.capture(local,uid),uid)!==raw)throw Error('端末側の保存内容が変わりました。やり直してください。');
 remote=h?.payload===raw?h:await F.write(api,h?.revision||0,raw);C.setMeta(local,C.metaRaw(uid,remote.revision,hash));status('クラウド保存を確認しました。このアカウントで自動同期が有効になりました。');
});
$('download').onclick=guard(async()=>{const api=await getF(),uid=F.signed(api),h=await F.head(api);if(!h)throw Error('クラウド保存がありません。');await restoreCloud(h,api,uid)});
$('previous').onclick=guard(async()=>{const api=await getF(),uid=F.signed(api),h=await F.head(api);if(!h?.previous)throw Error('直前の保存はありません。');fileSave(full(uid,C.parse(h.previous.payload,uid)),'cloud-previous');status('直前のクラウド保存を書き出しました。')},{exclusive:false});
$('export').onclick=guard(async()=>{fileSave(full(current(),map()),'full-backup');status('完全バックアップを書き出しました。')},{exclusive:false});
$('restoreFile').onclick=guard(async()=>{const file=$('file').files[0];if(!file)throw Error('バックアップファイルを選択してください。');if(file.size>12000000)throw Error('ファイルが大きすぎます。');const d=JSON.parse(await file.text()),uid=current();if(d?.format!=='ts-full-backup1')throw Error('完全バックアップ用のファイルではありません。');if(d.uid!==uid)throw Error('バックアップのアカウントと現在のアカウントが一致しません。元のアカウントでお試しください。');
 const all=C.rawKeys(d.keys,uid,true),target=C.parse(C.canonical(C.filter(all,uid)),uid,6000000);if(!confirm('現在の端末データは保護記録に保存します。ファイルの内容を復元して自動同期を停止します。\n'+title(target)))return;
 const j=await V.journal(local,uid,uid,target,null,C.canonical(map()));V.finish(local,j.id,j.record);remote=null;status('ファイルから復元しました。確認後にクラウド保存を再度有効にしてください。');
});
function showRecovery(){$('recovery').hidden=false;$('normal').hidden=true;$('back').hidden=true}
$('recover').onclick=guard(async()=>{const e=await V.get(local.getItem(C.JOURNAL));if(!e||e.kind!=='journal')throw Error('移行記録が見つかりません。');const r=JSON.parse(e.body);const uid=r.fromUid===r.toUid?r.fromUid:F.mainUid(await getF());const result=await V.recovery(local,uid);status(result==='rollback'?'移行前の端末データを復旧しました。':'ログイン先のデータ移行を完了しました。');$('back').hidden=false;$('recovery').hidden=true;$('normal').hidden=false;remote=null},{recovery:true});
$('exportJournal').onclick=guard(async()=>{const e=await V.get(local.getItem(C.JOURNAL));if(!e)throw Error('復旧記録がありません。');const r=JSON.parse(e.body);fileSave(full(r.fromUid,r.before),'recovery-before');status('移行前のデータを書き出しました。')},{exclusive:false,recovery:true});
(async()=>{if(local.getItem(C.JOURNAL)){showRecovery();status('復旧が必要です。データが保護されるまでゲームは起動しません。',true);return}$('normal').hidden=false;repaint();history();try{await getF();repaint();status('準備完了。端末のデータを変更せずに確認しました。')}catch{status('Firebaseに接続できません。端末内バックアップは利用できます。',true)}})();
})();
