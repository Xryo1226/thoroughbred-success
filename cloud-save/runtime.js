/* Non-destructive game startup guard; background sync only after explicit enrolment. */
(function(root){'use strict';
const C=root.TSCloudCore,V=root.TSCloudVault,F=root.TSCloudFirebase;if(C?.apiVersion!==4||V?.apiVersion!==4||!F)return;
const raw=root.localStorage;let game=null;
let generation=0,active=true,authOff=null,afterFlight=null,navigating=false;
let running=false,stopped=false,syncing=false,release=null,timer=null,saveTimer=null,lastUpload=0,gameSafe=()=>true,canOpen=()=>true;
function pending(){try{return !!game.getItem(C.JOURNAL)}catch{return true}}
function warning(text){let el=document.getElementById('tsCloudWarning1');if(!el){el=document.createElement('aside');el.id='tsCloudWarning1';el.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:2147483001;max-width:520px;margin:auto;padding:10px;background:#fff3d4;border:1px solid #b89a50;border-radius:10px;color:#4f3916;font:14px system-ui;box-shadow:0 2px 10px #0002';document.body.append(el)}el.replaceChildren(document.createTextNode(text+' '));let a=document.createElement('a');a.href='./cloud-save.html';a.textContent='セーブ管理';a.onclick=e=>{e.preventDefault();open()};el.append(a);let b=document.createElement('button');b.textContent='閉じる';b.style.cssText='float:right;padding:4px';b.onclick=()=>el.remove();el.append(b)}
function open(){if(navigating)return;if(!canOpen()){warning('プレイ中の処理が終わってからセーブ管理を開いてください。');return}navigating=true;invalidate();if(syncing){warning('同期を停止しました。処理の完了を待ってセーブ管理へ移動します。');afterFlight=()=>location.assign('./cloud-save.html')}else location.assign('./cloud-save.html')}
function block(msg){const el=document.createElement('main');el.textContent=msg;let a=document.createElement('a');a.href='./cloud-save.html';a.textContent='セーブ管理・復旧へ';el.append(document.createElement('br'),a);if(root.tsEmergencyBackup67){const b=document.createElement('button');b.textContent='緊急バックアップを書き出す';b.onclick=root.tsEmergencyBackup67;el.append(document.createElement('br'),b)}document.body.append(el)}
async function beforeFirstPlay(){let uid=null;try{const f=await Promise.race([F.connect(),new Promise((_,reject)=>setTimeout(()=>reject(Error('offline')),800))]);uid=F.mainUid(f)}catch{}game=await V.ensureNamespace(raw,uid);if(!pending())C.checkStartup(C.capture(game,null,true));}
function invalidate(){active=false;generation++;stopped=true;clearInterval(timer);clearTimeout(saveTimer);if(authOff)authOff()}
function valid(t,raw,f,uid){return active&&!stopped&&(!game.id||root.localStorage.getItem(C.ACTIVE)===game.id)&&t===generation&&!document.hidden&&!pending()&&gameSafe()&&game.getItem(C.META)===raw&&F.mainUid(f)===uid&&!f.auth.currentUser?.isAnonymous}
function startGame(source){if(running)return;if(pending()){block('データ移行が未完了です。復旧するまでゲームを起動しません。');return}running=true;const s=document.createElement('script');s.textContent=source.textContent;document.body.append(s)}
function boot(source){const run=async()=>{try{await beforeFirstPlay();if(active){const diverged=await V.legacyChanged(raw);if(!active)return;startGame(source);if(running&&diverged){stopped=true;warning('旧版の別保存が更新されています。旧版のデータは保持され、新版には上書きされません。旧版画面を閉じてセーブ管理を確認してください。')}}}catch(e){block(e.message)}};
 addEventListener('pagehide',()=>{navigating=false;afterFlight=null;invalidate();if(release)release()});addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 if(!navigator.locks){block('安全な保存用の排他機能が利用できません。セーブ管理で書き出してください。');return}navigator.locks.request(C.LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{if(!lock){block('別の画面でセーブデータを移行中です。完了後に再読み込みしてください。');return}const hold=new Promise(r=>release=r);await run();await hold}).catch(()=>block('セーブ保護の初期化に失敗しました。再読み込みしてください。'));
}
async function tick(){if(syncing||!active||stopped||document.hidden||pending()||!gameSafe()||!navigator.locks||!release)return;const m=C.meta(game),metaRaw=game.getItem(C.META),token=generation;if(!m)return;syncing=true;try{const f=await F.connect();if(!valid(token,metaRaw,f,m.uid))return;
 if(!authOff&&f.b?.onAuthStateChanged)authOff=f.b.onAuthStateChanged(f.auth,u=>{if(u?.uid!==m.uid||u.isAnonymous){generation++;stopped=true}});
 const guard=()=>valid(token,metaRaw,f,m.uid);
 const map=C.capture(game,m.uid);if(JSON.parse(map[C.ROOT]||'null')?.s?.practice)return;const raw=C.payload(map,m.uid),hash=await C.sha(raw);if(!guard())return;const rev=await F.revision(f);if(!guard())return;
 if(rev!==m.revision){stopped=true;warning('別の端末でセーブが更新されています。自動上書きせず、同期を停止しました。');return}
 if(hash===m.hash||Date.now()-lastUpload<30000)return;lastUpload=Date.now();
 const saved=await F.write(f,m.revision,raw,{guard});if(!guard()||saved.revision!==m.revision+1||saved.payload!==raw)return;
 C.setMeta(game,C.metaRaw(m.uid,saved.revision,hash));
 }catch(e){if(active&&token===generation&&game.getItem(C.META)===metaRaw&&/更新|同時|確認|不正|欠損|履歴|permission.denied/i.test(e.message||'')){stopped=true;warning('自動同期を停止しました。端末データは保持されています。')}}finally{syncing=false;if(afterFlight){const fn=afterFlight;afterFlight=null;if(navigating)fn()}}}
function notifySave(){if(!C.meta(game)||saveTimer||stopped)return;saveTimer=setTimeout(()=>{saveTimer=null;tick()},7000)}
function start(isSafe,openSafe){gameSafe=isSafe||gameSafe;canOpen=openSafe||gameSafe;if(timer)return;timer=setInterval(tick,45000);setTimeout(tick,12000);addEventListener('focus',tick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});addEventListener('storage',e=>{if(e.key===C.ACTIVE||e.key===null||C.allowed(e.key,null,true)){generation++;stopped=true;warning('旧版または別画面の保存変更を検出しました。同期を停止しました。セーブ管理で確認してください。');return}const k=C.logicalEvent(game,e.key);if(k===C.META||k===C.JOURNAL){generation++;}if(k===C.JOURNAL&&e.newValue){stopped=true;warning('別画面で保存の移行が開始されました。操作を中止してください。')}})}
root.TSCloudRuntime={apiVersion:4,gameStorage(){if(!running||!game||pending()||!active)throw Error('保護領域が利用できません。');return Object.assign(Object.create(game),{setItem(k,v){if(!active||pending())throw Error('保存保護が停止しています。');game.setItem(k,v)},removeItem(k){if(!active||pending())throw Error('保存保護が停止しています。');game.removeItem(k)}})},boot,start,open,notifySave};
})(globalThis);
