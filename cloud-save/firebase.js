/* Uses the same named Firebase app as the game, preserving the existing UID. */
(function(root){'use strict';
const C=root.TSCloudCore;
const base='https://www.gstatic.com/firebasejs/13.5.0/';
const cfg={apiKey:'AIzaSyDxC0AeZy-Xr6Bt5EACOXyKCt3FVn5mDXg',authDomain:'thoroughbred-success.firebaseapp.com',projectId:'thoroughbred-success',appId:'1:134056285048:web:cdc0f90116e27a99262e8d',databaseURL:'https://thoroughbred-success-default-rtdb.asia-southeast1.firebasedatabase.app/'};
let modules;
async function connect(name='friend25',temporary=false){if(!modules)modules=Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]).catch(e=>{modules=null;throw e});
 const [a,b,c]=await modules,app=a.getApps().find(x=>x.name===name)||a.initializeApp(cfg,name),auth=b.getAuth(app);await auth.authStateReady();if(temporary)await b.setPersistence(auth,b.inMemoryPersistence);const db=c.getDatabase(app);return {a,b,c,app,auth,db};
}
function mainUid(f){return f.auth.currentUser?.uid||null}
function signed(f){const u=f.auth.currentUser;if(!u||u.isAnonymous)throw Error('先にアカウントを登録してください。');return u.uid}
async function connected(f){await new Promise((resolve,reject)=>{let off=()=>{},done=false,t=setTimeout(()=>end(Error('通信を確認できません。端末内データを保持します。')),8000);function end(err){if(done)return;done=true;clearTimeout(t);off();err?reject(err):resolve()}off=f.c.onValue(f.c.ref(f.db,'.info/connected'),s=>{if(s.val()===true)end()},end)})}
const ref=(f,uid,child='')=>f.c.ref(f.db,'tsCloudSave1/'+uid+'/head'+child);
async function head(f){const uid=signed(f);await connected(f);return C.readHead((await f.c.get(ref(f,uid))).val(),uid)}
async function revision(f){const uid=signed(f);await connected(f);return Number((await f.c.get(ref(f,uid,'/revision'))).val()||0)}
async function write(f,expected,data){const uid=signed(f);C.parse(data,uid);await connected(f);const r=ref(f,uid);const old=C.readHead((await f.c.get(r)).val(),uid);if((old?.revision||0)!==expected)throw Error('クラウド側が更新されています。同期を停止しました。');
 let result=await f.c.runTransaction(r,v=>{if(mainUid(f)!==uid)return;try{C.readHead(v,uid)}catch{return}return C.nextHead(v,expected,data,f.c.serverTimestamp())},{applyLocally:false});
 if(!result.committed)throw Error('同時更新を検出しました。自動上書きはしません。');const stored=C.readHead(result.snapshot.val(),uid);
 if(stored.revision!==expected+1||stored.payload!==data)throw Error('保存内容の確認に失敗しました。');const check=await f.c.get(r);if(check.val()?.revision!==stored.revision||check.val()?.payload!==data)throw Error('保存後に別の端末で更新されました。再確認してください。');return stored;
}
async function upgrade(f,email,pass){let u=f.auth.currentUser;if(!u)u=(await f.b.signInAnonymously(f.auth)).user;if(!u.isAnonymous)throw Error('登録済みのアカウントです。');const uid=u.uid;const result=await f.b.linkWithCredential(u,f.b.EmailAuthProvider.credential(email,pass));if(result.user.uid!==uid)throw Error('既存IDの維持を確認できません。');await result.user.getIdToken(true);return result.user}
root.TSCloudFirebase={connect,mainUid,signed,connected,head,revision,write,upgrade};
})(globalThis);
