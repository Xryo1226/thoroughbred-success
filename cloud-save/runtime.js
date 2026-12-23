/* Non-destructive game startup guard; background sync only after explicit enrolment. */
(function(root){'use strict';
const C=root.TSCloudCore,V=root.TSCloudVault,F=root.TSCloudFirebase;if(!C||!V||!F)return;
let running=false,stopped=false,syncing=false,release=null,timer=null,saveTimer=null,lastUpload=0,gameSafe=()=>true,canOpen=()=>true;
function pending(){try{return !!localStorage.getItem(C.JOURNAL)}catch{return false}}
function warning(text){let el=document.getElementById('tsCloudWarning1');if(!el){el=document.createElement('aside');el.id='tsCloudWarning1';el.style.cssText='position:fixed;left:8px;right:8px;top:8px;z-index:2147483001;max-width:520px;margin:auto;padding:10px;background:#fff3d4;border:1px solid #b89a50;border-radius:10px;color:#4f3916;font:14px system-ui;box-shadow:0 2px 10px #0002';document.body.append(el)}el.replaceChildren(document.createTextNode(text+' '));let a=document.createElement('a');a.href='./cloud-save.html';a.textContent='セーブ管理';el.append(a);let b=document.createElement('button');b.textContent='閉じる';b.style.cssText='float:right;padding:4px';b.onclick=()=>el.remove();el.append(b)}
function open(){if(!canOpen()){warning('プレイ中の処理が終わってからセーブ管理を開いてください。');return}location.assign('./cloud-save.html')}
function block(msg){const el=document.createElement('main');el.textContent=msg;let a=document.createElement('a');a.href='./cloud-save.html';a.textContent='セーブ管理・復旧へ';el.append(document.createElement('br'),a);document.body.append(el)}
async function beforeFirstPlay(){try{if(!localStorage.getItem('ts-cloud-initialBackup1')&&Object.keys(C.capture(localStorage,null,true)).length){const id=await V.backup(localStorage,null,'v1.10.67 初回起動前');localStorage.setItem('ts-cloud-initialBackup1',id)}}catch{ /* Do not break existing play. All cloud writes still require a verified backup. */ }}
function startGame(source){if(running)return;if(pending()){block('データ移行が未完了です。復旧するまでゲームを起動しません。');return}running=true;const s=document.createElement('script');s.textContent=source.textContent;document.body.append(s)}
function boot(source){const run=async()=>{if(pending()){block('データ移行が未完了です。');return}await Promise.race([beforeFirstPlay(),new Promise(r=>setTimeout(r,2200))]);startGame(source)};
 if(!navigator.locks){run();return}navigator.locks.request(C.LOCK,{mode:'exclusive',ifAvailable:true},async lock=>{if(!lock){block('別の画面でセーブデータを移行中です。完了後に再読み込みしてください。');return}const hold=new Promise(r=>release=r);await run();await hold}).catch(()=>block('セーブ保護の初期化に失敗しました。再読み込みしてください。'));
 addEventListener('pagehide',()=>{if(release)release();clearInterval(timer)});addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
}
async function tick(){if(syncing||stopped||document.hidden||pending()||!gameSafe())return;const m=C.meta(localStorage);if(!m)return;syncing=true;try{const f=await F.connect();if(F.mainUid(f)!==m.uid||f.auth.currentUser?.isAnonymous){stopped=true;warning('アカウントの一致を確認できません。自動同期は停止しました。');return}
 const raw=C.payload(C.capture(localStorage,m.uid),m.uid),hash=await C.sha(raw),rev=await F.revision(f);
 if(rev!==m.revision){stopped=true;warning('別の端末でセーブが更新されています。自動上書きせず、同期を停止しました。');return}
 if(hash===m.hash)return;if(!gameSafe()||pending())return;
 const current=C.meta(localStorage);if(!current||current.uid!==m.uid||current.revision!==m.revision||current.hash!==m.hash)return;
 if(Date.now()-lastUpload<30000)return;lastUpload=Date.now();const saved=await F.write(f,m.revision,raw);C.setMeta(localStorage,C.metaRaw(m.uid,saved.revision,hash));
 }catch(e){if(/更新|同時|確認に失敗|permission.denied/i.test(e.message||'')){stopped=true;warning('自動同期を停止しました。端末データは保持されています。')}/* Offline/temporary failures: remain local and retry next interval. */}finally{syncing=false}}
function notifySave(){if(!C.meta(localStorage)||saveTimer||stopped)return;saveTimer=setTimeout(()=>{saveTimer=null;tick()},7000)}
function start(isSafe,openSafe){gameSafe=isSafe||gameSafe;canOpen=openSafe||gameSafe;if(timer)return;timer=setInterval(tick,45000);setTimeout(tick,12000);addEventListener('focus',tick);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});addEventListener('storage',e=>{if(e.key===C.JOURNAL&&e.newValue){stopped=true;warning('別画面で保存の移行が開始されました。操作を中止してください。')}})}
root.TSCloudRuntime={boot,start,open,notifySave};
})(globalThis);
