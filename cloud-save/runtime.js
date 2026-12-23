/* Non-destructive game startup guard; background sync only after explicit enrolment. */
(function(root){'use strict';
const C=root.TSCloudCore,V=root.TSCloudVault,F=root.TSCloudFirebase;if(!C||!V||!F)return;
let generation=0,active=true,authOff=null,afterFlight=null,navigating=false;
let running=false,stopped=false,syncing=false,release=null,timer=null,saveTimer=null,lastUpload=0,gameSafe=()=>true,canOpen=()=>true;
function pending(){try{return !!localStorage.getItem(C.JOURNAL)}catch{return true}}
function warning(text){let el=document.getElementById('tsCloudWarning1');if(!el){el=document.createElement('aside');el.id='tsCloudWarning1';el.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:2147483001;max-width:520px;margin:auto;padding:10px;background:#fff3d4;border:1px solid #b89a50;border-radius:10px;color:#4f3916;font:14px system-ui;box-shadow:0 2px 10px #0002';document.body.append(el)}el.replaceChildren(document.createTextNode(text+' '));let a=document.createElement('a');a.href='./cloud-save.html';a.textContent='セーブ管理';a.onclick=e=>{e.preventDefault();open()};el.append(a);let b=document.createElement('button');b.textContent='閉じる';b.style.cssText='float:right;padding:4px';b.onclick=()=>el.remove();el.append(b)}
function open(){if(navigating)return;if(!canOpen()){warning('プレイ中の処理が終わってからセーブ管理を開いてください。');return}navigating=true;invalidate();if(syncing){warning('同期を停止しました。処理の完了を待ってセーブ管理へ移動します。');afterFlight=()=>location.assign('./cloud-save.html')}else location.assign('./cloud-save.html')}
function block(msg){const el=document.createElement('main');el.textContent=msg;let a=document.createElement('a');a.href='./cloud-save.html';a.textContent='セーブ管理・復旧へ';el.append(document.createElement('br'),a);document.body.append(el)}
async function beforeFirstPlay(){try{const marker=localStorage.getItem('ts-cloud-initialBackup1');if(marker&&!(await V.get(marker)))throw Error('初回バックアップ記録が見つかりません。');if(!marker){const keys=C.capture(localStorage,null,true),meta=localStorage.getItem(C.META);if(!Object.keys(keys).length)return;let uid=null;try{const f=await Promise.race([F.connect(),new Promise((_,reject)=>setTimeout(()=>reject(Error('offline')),800))]);uid=F.mainUid(f)}catch{}const id=await V.add('local',{uid,reason:'v1.10.67 初回起動前',keys,meta});localStorage.setItem('ts-cloud-initialBackup1',id)}}catch{throw Error('初回バックアップの保存を確認できません。データを変更せず停止しました。セーブ管理から書き出してください。')}}
function invalidate(){active=false;generation++;stopped=true;clearInterval(timer);clearTimeout(saveTimer);if(authOff)authOff()}
function valid(t,raw,f,uid){return active&&!stopped&&t===generation&&!document.hidden&&!pending()&&gameSafe()&&localStorage.getItem(C.META)===raw&&F.mainUid(f)===uid&&!f.auth.currentUser?.isAnonymous}
function startGame(source){if(running)return;if(pending()){block('データ移行が未完了です。復旧するまでゲームを起動しません。');return}running=true;const s=document.createElement('script');s.textContent=source.textContent;document.body.append(s)}
function boot(source){const run=async()=>{if(pending()){block('データ移行が未完了です。');return}try{await beforeFirstPlay();if(active)startGame(source)}catch(e){block(e.message)}};
 addEventListener('pagehide',()=>{navigating=false;afterFlight=null;invalidate();if(release)release()});addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 if(!navigator.locks){run();return}navigator.locks.request(C.LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{if(!lock){block('別の画面でセーブデータを移行中です。完了後に再読み込みしてください。');return}const hold=new Promise(r=>release=r);await run();await hold}).catch(()=>block('セーブ保護の初期化に失敗しました。再読み込みしてください。'));
}
async function tick(){if(syncing||!active||stopped||document.hidden||pending()||!gameSafe()||!navigator.locks||!release)return;const m=C.meta(localStorage),metaRaw=localStorage.getItem(C.META),token=generation;if(!m)return;syncing=true;try{const f=await F.connect();if(!valid(token,metaRaw,f,m.uid))return;
 if(!authOff&&f.b?.onAuthStateChanged)authOff=f.b.onAuthStateChanged(f.auth,u=>{if(u?.uid!==m.uid||u.isAnonymous){generation++;stopped=true}});
 const guard=()=>valid(token,metaRaw,f,m.uid);
 const map=C.capture(localStorage,m.uid);if(JSON.parse(map[C.ROOT]||'null')?.s?.practice)return;const raw=C.payload(map,m.uid),hash=await C.sha(raw);if(!guard())return;const rev=await F.revision(f);if(!guard())return;
 if(rev!==m.revision){stopped=true;warning('別の端末でセーブが更新されています。自動上書きせず、同期を停止しました。');return}
 if(hash===m.hash||Date.now()-lastUpload<30000)return;lastUpload=Date.now();
 const saved=await F.write(f,m.revision,raw,{guard});if(!guard()||saved.revision!==m.revision+1||saved.payload!==raw)return;
 C.setMeta(localStorage,C.metaRaw(m.uid,saved.revision,hash));
 }catch(e){if(active&&token===generation&&localStorage.getItem(C.META)===metaRaw&&/更新|同時|確認|不正|欠損|履歴|permission.denied/i.test(e.message||'')){stopped=true;warning('自動同期を停止しました。端末データは保持されています。')}}finally{syncing=false;if(afterFlight){const fn=afterFlight;afterFlight=null;if(navigating)fn()}}}
function notifySave(){if(!C.meta(localStorage)||saveTimer||stopped)return;saveTimer=setTimeout(()=>{saveTimer=null;tick()},7000)}
function start(isSafe,openSafe){gameSafe=isSafe||gameSafe;canOpen=openSafe||gameSafe;if(timer)return;timer=setInterval(tick,45000);setTimeout(tick,12000);addEventListener('focus',tick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});addEventListener('storage',e=>{if(e.key===C.META||e.key===C.JOURNAL){generation++;}if(e.key===C.JOURNAL&&e.newValue){stopped=true;warning('別画面で保存の移行が開始されました。操作を中止してください。')}})}
root.TSCloudRuntime={boot,start,open,notifySave};
})(globalThis);
