/* One raster surface for the existing main-game race geometry. Presentation only. */
(function(root){
'use strict';
const states=new WeakMap(),visual=typeof module==='object'&&module.exports?require('./spark2-smooth.js'):root.TSNationSmooth60;
function create(track){
 const doc=track.ownerDocument,canvas=doc.createElement('canvas'),dpr=Math.min(2.5,Math.max(1,doc.defaultView?.devicePixelRatio||1));
 const w=340,h=205;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 canvas.className='nationalTrack61';canvas.setAttribute('role','img');canvas.setAttribute('aria-label','レースの走行映像');
 const ctx=canvas.getContext('2d',{alpha:false})||canvas.getContext('2d');if(!ctx)return null;
 ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
 track.replaceChildren(canvas);const s={canvas,ctx,doc,dpr,sprites:new Map()};states.set(track,s);return s;
}
function paint(track,{xs,leadM,leadX,scale,goalX,bend,surface,replaying,dist,colors,spread,hasOwn,label,railTravel}){
 let s=states.get(track);if(!s)s=create(track);if(!s)return false;
 const g=s.ctx;
 g.fillStyle='#a8c77e';g.fillRect(0,0,340,205);
 g.beginPath();g.moveTo(0,30+bend(0));g.quadraticCurveTo(170,30+bend(170)-10,340,30);g.lineTo(340,168);g.quadraticCurveTo(170,168+bend(170)-10,0,168+bend(0));g.closePath();
 g.fillStyle=surface==='ダート'?'#bd976a':'#70a65b';g.fill();
 g.beginPath();g.moveTo(0,168+bend(0));g.quadraticCurveTo(170,168+bend(170)-10,340,168);g.strokeStyle='#fff';g.lineWidth=3;g.stroke();
 g.beginPath();for(const {x,major} of visual.railMarks({leadM,leadX,replaying,scale,railTravel})){const b=bend(x),length=major?18:12;g.moveTo(x,31+b);g.lineTo(x,31+b+length);g.moveTo(x,167+b-length);g.lineTo(x,167+b)}
 g.globalAlpha=.45;g.lineWidth=1;g.stroke();g.globalAlpha=1;
 if(goalX<=340){g.beginPath();g.moveTo(goalX,30);g.lineTo(goalX,168);g.lineWidth=3;g.stroke()}
 g.textBaseline='alphabetic';
 for(const x of xs){
  const xx=leadX-(leadM-x.pos*dist/100)*scale,yy=151-x.lane*24+bend(xx)+visual.strideOffset(x,dist),own=x.nationalOwn||!x.h,key=x.num+'|'+x.frame+'|'+own;
  let sprite=s.sprites.get(key);
  if(!sprite){
   sprite=s.doc.createElement('canvas');sprite.width=Math.round(32*s.dpr);sprite.height=Math.round(22*s.dpr);
   const a=sprite.getContext('2d');if(!a)return false;a.setTransform(sprite.width/32,0,0,sprite.height/22,0,0);a.translate(12,11);
   a.beginPath();a.ellipse(0,0,10,5.5,0,0,Math.PI*2);a.fillStyle=own?'#ffdc39':colors[x.frame-1]||'#fff';a.fill();a.strokeStyle=own?'#a56800':'#444';a.lineWidth=1.5;a.stroke();
   a.beginPath();a.moveTo(5,-3);a.lineTo(10,-8);a.lineTo(14,-6);a.lineTo(11,-1);a.closePath();a.fillStyle=own?'#b87921':'#514438';a.fill();
   a.font='bold 8px system-ui, sans-serif';a.textAlign='center';a.textBaseline='alphabetic';a.fillStyle=own||[1,5].includes(x.frame)?'#222':'#fff';a.fillText(String(x.num),0,3);
   s.sprites.set(key,sprite);
  }
  // The picture and horse number never change mid-race: one blit, no DOM or text layout.
  g.drawImage(sprite,xx-12,yy-11,32,22);
 }
 g.fillStyle='#173b24';g.font='11px system-ui, sans-serif';g.textAlign='left';g.fillText(hasOwn?'黄色＝愛馬 ／ 前方 →':label+' ／ 前方 →',10,195);
 g.font='10px system-ui, sans-serif';g.textAlign='right';g.fillText('先頭〜最後方 '+spread.toFixed(1)+'m',330,195);
 track.dataset.nationalRenderer='canvas';return true;
}
function release(track){states.delete(track);track.replaceChildren();delete track.dataset.nationalRenderer}
function metrics(){
 let previous=null,intervals=0,intervalTotal=0,slow=0,maxGap=0,draws=0,drawTotal=0,maxDraw=0,progress=null,lastAdvance=null,maxReplayStallMs=0;
 return {record(ts,paintMs,leadPercent){if(Number.isFinite(leadPercent)&&leadPercent>=10&&leadPercent<=90){if(progress===null||leadPercent>progress+.001){progress=leadPercent;lastAdvance=ts}else if(lastAdvance!==null)maxReplayStallMs=Math.max(maxReplayStallMs,ts-lastAdvance)}else{progress=null;lastAdvance=null}if(previous!==null){const gap=Math.max(0,ts-previous);intervals++;intervalTotal+=gap;if(gap>=50)slow++;maxGap=Math.max(maxGap,gap)}previous=ts;draws++;drawTotal+=Math.max(0,paintMs);maxDraw=Math.max(maxDraw,paintMs)},pause(){previous=null;progress=null;lastAdvance=null},snapshot(renderer){return {renderer,frames:draws,fps:intervalTotal>0?Math.round(1000*intervals/intervalTotal):null,avgPaintMs:draws?Math.round(drawTotal/draws*10)/10:null,maxPaintMs:Math.round(maxDraw),slowFrames:slow,maxGapMs:Math.round(maxGap),maxReplayStallMs:Math.round(maxReplayStallMs)}}};
}
const api={paint,release,metrics};if(typeof module==='object'&&module.exports)module.exports=api;else root.TSNationCanvas61=api;
})(typeof window==='object'?window:{});
