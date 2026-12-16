/* TS National Rank v0.1 — development only until trusted training & Firebase setup. */
(() => {
 'use strict';
 const dev=['localhost','127.0.0.1','[::1]'].includes(location.hostname)&&new URLSearchParams(location.search).get('rankPreview')==='1';
 const beta=!!window.tsRankBetaConnection;
 const spark=window.tsRankBetaConnection?.mode==='spark';
 const production=false; // Explicit release gate: do not enable until server verification and rollout approval.
 window.tsRankAvailable=()=>dev||beta||production;
 let uid=new URLSearchParams(location.search).get('rankDevUid')||'u0';
 const styles=['逃げ','先行','差し','追込'];
 const classColors={C3:'#427d58',C2:'#427d58',C1:'#427d58',B2:'#346c9c',B1:'#346c9c',A2:'#ad5148',A1:'#ad5148'};
 const fmt=v=>Number(v||0).toLocaleString('ja-JP'),signed=v=>v>0?'+'+v:String(v);
 const date=t=>new Date(t).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'});
 let client=null,root=null,poll=null,anim=null,session=0,tab='race',state=null,horseId='',style='先行',jockey=0,mode='ordinary',rankType='horse',rankRows=[],busy=false,error='',raceKey='',clockOffset=0;
 function el(tag,className='',value=''){let e=document.createElement(tag);if(className)e.className=className;if(value!==undefined&&value!=='')e.textContent=value;return e}
 function btn(label,fn,className=''){const b=el('button',className,label);b.type='button';b.onclick=fn;return b}
 function add(parent,...children){parent.append(...children);return parent}
 function panel(title){return add(el('section','nr-panel'),el('h2','',title))}
 function badge(c){let e=el('span','nr-class',c);e.style.background=classColors[c]||'#61786a';return e}
 function metric(label,value){return add(el('div','nr-metric'),el('small','',label),el('b','',value))}
 function updateClock(t){if(Number.isFinite(t))clockOffset=t-Date.now()}
 const serverNow=()=>Date.now()+clockOffset;
 async function call(name,args={}){
   if(beta){const out=await window.tsRankBetaConnection.call(name,args);uid=window.tsRankBetaConnection.uid;return out}
   if(dev){const r=await fetch('/__tsrank_dev/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({uid,data:args})});const json=await r.json();if(!r.ok)throw Error(json.error||'通信エラー');return json}
   if(!production)throw Error('現在は公開していません');
   if(!client){await window.frConnect25();if(typeof frUid25!=='undefined')uid=frUid25;const base='https://www.gstatic.com/firebasejs/13.5.0/';const [a,f]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-functions.js')]);const app=a.getApp('friend25'),functions=f.getFunctions(app,'asia-northeast1');client=(n,d)=>f.httpsCallable(functions,n)(d).then(v=>v.data)}
   return client('tsRank'+name,args);
 }
 function stopTimers(){clearTimeout(poll);poll=null;if(anim)cancelAnimationFrame(anim);anim=null}
 function close(){session++;stopTimers();root?.remove();root=null;state=null;busy=false;error='';raceKey=''}
 function showError(e){error=e?.message||String(e);if(root){const box=root.querySelector('.nr-error');if(box){box.hidden=false;box.textContent=error}}}
 async function action(fn){if(busy||!root)return;busy=true;error='';const token=session;try{await fn()}catch(e){if(token===session)showError(e)}finally{if(token===session&&root){busy=false;render()}}}
 async function refresh(){const token=session;const s=await call('State');if(token!==session||!root)return;state=s;updateClock(s.serverNow);if(!s.horses.some(h=>h.id===horseId)){horseId=s.horses[0]?.id||'';style=s.horses[0]?.snapshot.style||'先行';mode='ordinary'}render()}
 async function fetchRanking(){const token=session,type=rankType;const rows=await call('Leaderboard',{type});if(token===session&&rankType===type&&root){rankRows=rows;render()}}
 function runPoll(){
   clearTimeout(poll);if(!root||tab!=='race'||busy)return;
   const r=state?.active;let delay=beta?Math.max(5000,Math.min(30000,(state?.closeAt||serverNow()+30000)-serverNow()+500)):6000;
   if(r?.status==='open')delay=beta?4500:2500;
   else if(r?.status==='running')delay=Math.max(1000,r.finishAt-serverNow()+350);
   poll=setTimeout(async()=>{if(!root||tab!=='race')return;if(beta&&document.hidden){runPoll();return}const token=session;try{if(r&&['open','running'].includes(r.status)){let fresh=await call('Race',{raceId:r.id});if(token!==session||!root)return;state.active=fresh;updateClock(fresh.serverNow);if(['finished','cancelled'].includes(fresh.status))await refresh();else render()}else await refresh()}catch(e){if(token===session){showError(e);runPoll()}}},delay)
 }
 function field(label,options,selected,onChange){let l=el('label','nr-label',label),s=el('select');for(const o of options){let op=el('option','',o.label);op.value=o.value;s.append(op)}s.value=selected;s.onchange=()=>onChange(s.value);l.append(s);return l}
 function renderHome(body){
   const s=state,h=s.horses.find(x=>x.id===horseId);
   const stats=panel('トレーナー成績');add(stats,add(el('div','nr-metrics'),metric('TP',fmt(s.trainer.tp)),metric('出走',fmt(s.trainer.runs)),metric('勝利',fmt(s.trainer.wins))));body.append(stats);
   if(!h){const p=panel('出走馬');add(p,el('p','nr-note','全国ランク戦にはサーバー側で育成記録を確認済みの引退馬が必要です。現在の端末内セーブはそのまま保持されます。'),btn('更新',()=>action(refresh),'nr-primary'));body.append(p);return}
   const horse=panel('出走馬を選択');
   horse.append(field('殿堂馬',s.horses.map(x=>({value:x.id,label:x.class+'　'+x.snapshot.name})),horseId,v=>{horseId=v;style=s.horses.find(x=>x.id===v).snapshot.style;mode='ordinary';render()}));
   const row=add(el('div','nr-row'),badge(h.class),el('b','nr-horse',h.snapshot.name));horse.append(row,add(el('div','nr-metrics'),metric('CP',h.cp+' / 100'),metric('RP',fmt(h.rp)),metric('全国戦',h.runs+'戦'+h.wins+'勝')));
   const meter=el('div','nr-meter'),fill=el('i');fill.style.width=h.cp+'%';meter.append(fill);horse.append(meter);body.append(horse);
   const race=panel('レース選択'),special=s.special.filter(x=>x.class===h.class&&x.openAt<=serverNow()&&x.closeAt>serverNow()),options=[{value:'ordinary',label:'普通競走'},...special.map(x=>({value:x.id,label:x.class+'特別　'+date(x.closeAt)}))];if(!options.some(x=>x.value===mode))mode='ordinary';
   race.append(field('競走',options,mode,v=>{mode=v;render()}));const event=special.find(x=>x.id===mode),c=event?.condition||s.conditions[h.class],at=event?.closeAt||s.closeAt;
   const fitDist=Math.max(0,Math.abs(h.snapshot.dist-c.dist)-h.snapshot.adapt*100),fit=fitDist<=200?'◎':fitDist<=400?'○':fitDist<=800?'△':'×',surf=h.snapshot.surface===c.surface||h.snapshot.surface==='万能'?'◎':h.snapshot.surfaceAdapt45>=3?'○':h.snapshot.surfaceAdapt45>0?'△':'×';
   race.append(add(el('div','nr-condition'),el('b','',c.venue+'　'+c.surface+c.dist+'m　'+c.going),el('small','','距離 '+fit+'　馬場 '+surf),el('small','','締切 '+date(at)+(event&&Number.isFinite(event.registrationCount)?'　登録 '+event.registrationCount+'頭':''))));
   race.append(add(el('div','nr-two'),field('騎手',s.jockeys.map((x,i)=>({value:String(i),label:x})),String(jockey),v=>{jockey=+v}),field('作戦',styles.map(v=>({value:v,label:v+(v===h.snapshot.style?' ◎':'')})),style,v=>{style=v})));
   const join=btn('出走登録',()=>action(async()=>{const name=beta?window.tsRankBetaConnection.trainerName:dev?'テスト調教師 '+uid:(typeof window.name26==='function'?window.name26():'');state.active=await call('Join',{horseId,style,jockey,window:s.window,trainerName:name||'トレーナー',...(event?{specialId:event.id}:{})});updateClock(state.active.serverNow)}),'nr-primary');join.disabled=busy||at<=serverNow();race.append(join,el('small','nr-note','7〜18頭・CPUなし。6頭以下は中止。'));body.append(race);
 }
 function renderRace(body,r){
   let p=panel(r.class+(r.kind==='special'?'特別':'普通競走'));p.append(add(el('div','nr-condition'),el('b','',r.condition.venue+' '+r.condition.surface+r.condition.dist+'m '+r.condition.going),el('small','',r.status==='open'?'締切 '+date(r.closeAt):r.status==='running'?'発走 '+date(r.startAt):'結果確定')));body.append(p);
   if(r.status==='open'){
     p.append(add(el('div','nr-metrics'),metric('登録頭数',r.registrationCount+'頭'),metric('最大出走枠','18頭'),metric('状態',r.kind==='special'?(r.inCut?'出走圏内':'補欠'):'募集中')));
     const list=el('div','nr-list');for(const h of r.roster){list.append(add(el('div','nr-entry'),el('b','',h.name),el('small','','RP '+fmt(h.rp))))}p.append(list);
     const b=btn('登録を取り消す',()=>action(async()=>{await call('Leave',{raceId:r.id});state.active=null;await refresh()}),'nr-outline');b.disabled=busy||serverNow()>=r.closeAt;p.append(b);return;
   }
   if(r.status==='running'){
     if(!r.replay){p.append(el('p','nr-note','出走枠外となりました。次のレースに登録できます。'),btn('戻る',()=>action(async()=>{state.active=null;await refresh()}),'nr-primary'));return}
     let replay;try{replay=JSON.parse(r.replay)}catch{p.append(el('p','','リプレイを読み込めませんでした'));return}
     const caption=el('p','nr-race-status'),canvas=el('canvas','nr-canvas');canvas.width=680;canvas.height=330;p.append(caption,canvas,el('small','nr-note',spark?'締切時の同じ出走馬と乱数で各端末がレースを再生します。':'全出走者が同じサーバー計算結果を再生します。'));
     const ctx=canvas.getContext('2d');if(anim)cancelAnimationFrame(anim);
     function draw(){if(!root||!canvas.isConnected)return;let elapsed=serverNow()-r.startAt,frame=Math.max(0,Math.min(replay.frames.length-1,elapsed/replay.intervalMs)),i=Math.floor(frame),next=Math.min(i+1,replay.frames.length-1),f=frame-i,points=replay.frames[i].map((xy,j)=>[xy[0]+(replay.frames[next][j][0]-xy[0])*f,xy[1]]);
       ctx.fillStyle=r.condition.surface==='芝'?'#53874d':'#b99870';ctx.fillRect(0,0,680,330);ctx.fillStyle='#e8eadb';ctx.fillRect(0,18,680,4);ctx.fillRect(0,307,680,4);
       ctx.strokeStyle='#ffffff55';for(let j=1;j<5;j++){ctx.setLineDash([12,14]);ctx.beginPath();ctx.moveTo(0,30+j*53);ctx.lineTo(680,30+j*53);ctx.stroke()}ctx.setLineDash([]);
       let lead=Math.max(...points.map(x=>x[0]));const sorted=points.map((v,j)=>({pos:v[0],lane:v[1],j})).sort((a,b)=>a.pos-b.pos);
       for(const h of sorted){const e=replay.roster[h.j];let x=540-(lead-h.pos)*r.condition.dist/100*2.6,y=39+h.lane*54;x=Math.max(20,Math.min(650,x));ctx.fillStyle=e.uid===uid?'#ffe08c':'#f1f1e5';ctx.strokeStyle='#234334';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,19,12,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#20392d';ctx.font='bold 15px system-ui';ctx.textAlign='center';ctx.fillText(e.num,x,y+5)}
       caption.textContent=elapsed<0?'発走まで '+Math.ceil(-elapsed/1000)+'秒':elapsed>=replay.durationMs?'ゴール・着順確定中…':replay.pace+'ペース　残り '+Math.max(0,Math.round(r.condition.dist*(1-lead/100)))+'m';if(elapsed<replay.durationMs)anim=requestAnimationFrame(draw)
     }draw();return;
   }
   if(r.status==='cancelled'){p.append(el('h2','','開催中止'),el('p','nr-note',r.reason||'出走頭数不足。ポイント変動はありません。'));return}
   if(r.status==='finished'&&r.results){const own=r.results.find(x=>x.uid===uid),table=el('div','nr-list');if(own){p.append(add(el('div','nr-result'),el('h2','',own.place+'着　'+own.name),el('b','',own.beforeClass!==own.afterClass?own.beforeClass+' → '+own.afterClass+(own.instantPromotion?'（特別優勝・即昇級）':''):own.afterClass+' 維持'),add(el('div','nr-metrics'),metric('CP',signed(own.cpDelta)),metric('RP',signed(own.rpDelta)),metric('TP',signed(own.tpDelta)))))}for(const x of r.results)table.append(add(el('div','nr-entry'),el('b','',x.place+'着　'+x.name),el('small','',x.time.toFixed(2)+'秒')));p.append(table)}
 }
 function render(){
   if(!root)return;stopTimers();const body=root.querySelector('.nr-body');body.replaceChildren();const tabs=root.querySelectorAll('.nr-tabs button');tabs.forEach((b,i)=>b.setAttribute('aria-selected',String((i===0?'race':'ranking')===tab)));
   const msg=root.querySelector('.nr-error');msg.hidden=!error;msg.textContent=error;
   if(tab==='ranking'){const p=panel(spark?'テストランキング':'全国ランキング');p.append(add(el('div','nr-two'),btn('競走馬',()=>{rankType='horse';rankRows=[];render();action(fetchRanking)},rankType==='horse'?'nr-primary':'nr-outline'),btn('トレーナー',()=>{rankType='trainer';rankRows=[];render();action(fetchRanking)},rankType==='trainer'?'nr-primary':'nr-outline')));for(const x of rankRows)p.append(add(el('div','nr-entry'),el('b','',x.rank+'位　'+x.name+(x.class?'　'+x.class:'')),el('small','',fmt(x.rp??x.tp)+(x.rp!=null?' RP':' TP'))));if(!rankRows.length)p.append(el('p','nr-note',busy?'取得中…':'ランキングはまだありません'));body.append(p);return}
   if(!state){body.append(el('p','nr-note',busy?'接続中…':'接続を確認してください'),btn('更新',()=>action(refresh),'nr-outline'));return}
   const active=state.active,playing=active&&(['open','running'].includes(active.status)&&(active.status!=='running'||active.selected!==false));
   if(active)renderRace(body,active);if(!playing)renderHome(body);runPoll()
 }
 window.tsRankOpen=()=>{
   if(!window.tsRankAvailable())return;
   close();tab='race';rankType='horse';rankRows=[];horseId='';style='先行';jockey=0;mode='ordinary';
   root=el('div','nr-root');root.id='tsNationalRank';root.setAttribute('role','dialog');root.setAttribute('aria-label','全国ランク戦');
   const head=add(el('header','nr-head'),add(el('div',''),el('small','','THOROUGHBRED SUCCESS'),el('h1','','全国ランク戦')),btn('×',close,'nr-close'));head.querySelector('button').setAttribute('aria-label','閉じる');
   const tabs=add(el('div','nr-tabs'),btn('レース',()=>{tab='race';render();action(refresh)}),btn('ランキング',()=>{tab='ranking';render();action(fetchRanking)}));
   const msg=el('p','nr-error');msg.hidden=true;const body=el('main','nr-body');
   root.append(head);if(spark)root.append(el('div','nr-dev','Spark無料テスト・正式ランキングには反映されません'));else if(beta)root.append(el('div','nr-dev','招待テスト版・正式ランキングには反映されません'));else if(dev)root.append(el('div','nr-dev','ローカル開発テスト・本番ランキングには反映されません'));root.append(tabs,msg,body);document.body.append(root);render();action(refresh);
 };
})();
