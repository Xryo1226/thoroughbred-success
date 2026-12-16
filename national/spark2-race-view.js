/* Shared, clock-driven presentation of the canonical national replay. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
function presentationDuration(replay){const p=replay?.photo;return replay.durationMs+(p?(p.stop-p.start)*15+34*45+10*45:0)}
function sample(replay,elapsed){
 const duration=replay.durationMs,p=replay.photo;let t=clamp(elapsed,0,duration),mode='';
 if(elapsed>=duration&&p){const e=elapsed-duration,span=(p.stop-p.start)*15;if(e<span){t=p.start+e/15;mode='slow'}else if(e<span+34*45){t=p.stop;mode='freeze'}else if(e<span+44*45){t=Math.min(duration,p.stop+e-span-34*45);mode='runout'}}
 const frame=clamp(t/replay.intervalMs,0,replay.frames.length-1),i=Math.floor(frame),j=Math.min(i+1,replay.frames.length-1),f=frame-i;
 return {elapsed,replayTime:t,mode,phase:elapsed<0?'pre':elapsed>=presentationDuration(replay)?'goal':'race',points:replay.frames[i].map((xy,k)=>[xy[0]+(replay.frames[j][k][0]-xy[0])*f,xy[1]+(replay.frames[j][k][1]-xy[1])*f])};
}
function photo(order,duration){const x=order.slice(0,5).find((v,i)=>[order[i-1],order[i+1]].some(y=>y&&Math.abs(y.time-v.time)<=.160001));if(!x)return null;const stop=clamp(x.time*180,0,duration);return {start:Math.max(0,stop-225),stop}}
// Match the original Dream race's projected distance per metre, while
// integrating only forward travel. A change in zoom cannot shift all the
// past metres or make the fence reverse. Every device uses the same timeline.
function railTimeline(replay,dist){
 const values=new Float64Array(replay.frames.length);let prevM=0,prevScale=8;
 for(let i=0;i<replay.frames.length;i++){
  const frame=replay.frames[i],lead=Math.max(...frame.map(x=>x[0]))*dist/100,tail=Math.min(...frame.map(x=>x[0]))*dist/100;
  const blend=clamp((65-(dist-lead))/40,0,1),scale=Math.min(8,260/Math.max(32,lead-tail))*(1-blend)+5*blend;
  if(i)values[i]=values[i-1]+Math.max(0,lead-prevM)*(scale+prevScale)/2;
  prevM=lead;prevScale=scale;
 }
 return {at(time){const at=clamp(time/replay.intervalMs,0,values.length-1),i=Math.floor(at),j=Math.min(i+1,values.length-1);return values[i]+(values[j]-values[i])*(at-i)}};
}
const api={sample,presentationDuration,photo,railTimeline};
if(typeof module==='object'&&module.exports)module.exports=api;else root.TSNationRaceView58=api;
})(typeof window==='object'?window:{});
