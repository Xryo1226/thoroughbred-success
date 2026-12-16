/* The actual main-game race screen and paint195 renderer are used, not a copy. */
(function(root){
'use strict';
// Local diagnostics only; no custom renderer or animation is involved.
function metrics(){
 let previous=null,intervals=0,intervalTotal=0,slow=0,maxGap=0,draws=0,drawTotal=0,maxDraw=0,progress=null,lastAdvance=null,maxReplayStallMs=0;
 return {record(ts,paintMs,leadPercent){if(Number.isFinite(leadPercent)&&leadPercent>=10&&leadPercent<=90){if(progress===null||leadPercent>progress+.001){progress=leadPercent;lastAdvance=ts}else if(lastAdvance!==null)maxReplayStallMs=Math.max(maxReplayStallMs,ts-lastAdvance)}else{progress=null;lastAdvance=null}if(previous!==null){const gap=Math.max(0,ts-previous);intervals++;intervalTotal+=gap;if(gap>=50)slow++;maxGap=Math.max(maxGap,gap)}previous=ts;draws++;drawTotal+=Math.max(0,paintMs);maxDraw=Math.max(maxDraw,paintMs)},pause(){previous=null;progress=null;lastAdvance=null},snapshot(renderer){return {renderer,frames:draws,fps:intervalTotal>0?Math.round(1000*intervals/intervalTotal):null,avgPaintMs:draws?Math.round(drawTotal/draws*10)/10:null,maxPaintMs:Math.round(maxDraw),slowFrames:slow,maxGapMs:Math.round(maxGap),maxReplayStallMs:Math.round(maxReplayStallMs)}}};
}
function createView({doc,paint,phaseText,cinemaLabel,cinemaAudio,sound,music,recover,sample,metrics:diagnostics=metrics(),setTimer=typeof setInterval==='function'?setInterval:null,clearTimer=typeof clearInterval==='function'?clearInterval:null,now=Date.now,monotonic=()=>performance.now()},payload){
 const {race,replay,uid}=payload,c=race.condition,r=[race.class+(race.kind==='special'?'特別競走':'普通競走'),0,race.kind==='special'?'特別':'条件',c.surface,c.dist,replay.roster.length,0,0,0,c.venue];
 const ids=['raceLayer106','racebox','phase','track','raceGround103','raceDots103','raceGap103','skillRace065',...Array.from({length:18},(_,i)=>'raceHorse103_'+(i+1))],parked=[];
 const el=(tag,cls='',value='')=>{let x=doc.createElement(tag);x.className=cls;x.textContent=value;return x};
 for(const id of ids){let old=doc.getElementById(id);if(old){parked.push([old,id]);old.id='tsNationalPark58_'+id}}
 const layer=el('div');layer.id='raceLayer106';layer.style.zIndex='2147483647';layer.setAttribute('role','region');layer.setAttribute('aria-label','全国オンラインレース');
 const head=el('div','raceHeading106');head.append(el('small','',r[2]+' '+c.venue),el('h1','',r[0]),el('p','',c.surface+' '+c.dist+'m ／ '+c.going));
 const box=el('div');box.id='racebox';const phase=el('p');phase.id='phase';const track=el('div','course195');track.id='track';box.append(phase,track);
 const draw=el('div','raceIntro106');draw.style.cssText='padding:12px;justify-content:center;gap:5px;overflow:hidden';
 const title=el('h2','','枠順抽選会');title.style.margin='0';const label=el('p','',c.venue+'・'+c.surface+c.dist+'m');
 const rows=el('div');rows.style.cssText='width:min(100%,420px);overflow:auto;min-height:0;max-height:68dvh;color:#20382c;background:white;border-radius:8px;padding:5px 12px';
 const colors=['#fff','#222','#c43d3d','#3169bc','#e2c539','#388b50','#e58a32','#df92b0'];
 const names=replay.roster.map(x=>{const row=el('div','entry'),num=el('b','',String(x.num)),name=el('span','','…');num.style.cssText='background:'+colors[x.frame-1]+';color:'+([1,5,8].includes(x.frame)?'#222':'#fff')+';padding:4px;min-width:27px;text-align:center';name.style.fontWeight=x.uid===uid?'bold':'normal';row.style.cssText='padding:3px 0;min-height:26px';row.append(num,name);rows.append(row);return name});
 const clock=el('p','','');draw.append(title,label,rows,clock);layer.append(head,box,draw);doc.body.append(layer);
 let stage='',count=0,closed=false,cinema={},goal=false,request=null;
 const hadRaceFull=doc.body.classList?.contains('raceFull106');doc.body.classList?.add('raceFull106');
 music('race');recover();
 function update(frame){
  if(closed)return;
  const elapsed=frame.elapsed,next=elapsed<-2000?'draw':elapsed<0?'intro':'race';
  if(next!==stage){stage=next;if(next==='intro'){title.textContent=r[0];label.textContent='まもなく発走';rows.hidden=true;draw.style.gap='12px';sound('fanfare')}if(next==='race'){draw.remove();if(elapsed<600&&!goal&&count===0)sound('fanfare')}}
  if(next==='draw'){const n=Math.min(names.length,Math.max(1,Math.floor((elapsed+10000)/7000*names.length)));for(let i=count;i<n;i++)names[i].textContent=replay.roster[i].name;if(n>count){sound('click');count=n}const t='発走まで '+Math.ceil(-elapsed/1000)+'秒';if(clock.textContent!==t)clock.textContent=t;return}
  if(next==='intro'){const t=Math.ceil(-elapsed/1000)+'秒';if(clock.textContent!==t)clock.textContent=t;return}
  const xs=replay.roster.map((x,i)=>({num:x.num,frame:x.frame,n:x.name,style:x.style,h:{skills:x.skills||[]},nationalOwn:x.uid===uid,pos:frame.points[i][0],lane:frame.points[i][1]})),lead=xs.reduce((a,b)=>b.pos>a.pos?b:a);
  if(frame.mode){if(track.dataset.photoReplay!==frame.mode)track.dataset.photoReplay=frame.mode}else if(track.dataset.photoReplay)delete track.dataset.photoReplay;
  paint(xs,r,lead,replay.pace);cinemaAudio(cinema,frame.mode);if(frame.mode)cinemaLabel(frame.mode);
  if(frame.phase==='goal'){phaseText('ゴール ／ 着順確定中…');if(!goal){goal=true;sound('gain');payload.onGoal?.(diagnostics?.snapshot('svg'))}}
 }
 // Exactly the friend race cadence: once every 45ms, sample server-
 // adjusted elapsed time and call the same main painter. Never add motion.
 function stopClock(){if(request!==null&&clearTimer)clearTimer(request);request=null}
 function tick(){
  if(closed||goal)return;
  const ts=monotonic(),frame=sample(replay,now()+(payload.offset||0)-race.startAt);
  update(frame);
  if(frame.phase==='race'&&!frame.mode&&frame.elapsed<replay.durationMs)diagnostics?.record(ts,monotonic()-ts,Math.max(...frame.points.map(x=>x[0])));
  else diagnostics?.pause();
  if(frame.phase==='goal')stopClock();
 }
 if(sample&&setTimer){tick();if(!closed&&!goal)request=setTimer(tick,45)}
 function close(){if(closed)return;closed=true;stopClock();layer.remove();if(!hadRaceFull)doc.body.classList?.remove('raceFull106');for(const [x,id] of parked)x.id=id;cinemaAudio(cinema,'')}
 return {update,close};
}
if(typeof module==='object'&&module.exports)module.exports={createView,metrics};else root.tsNationalPresentation58={createView};
})(typeof window==='object'?window:{});
