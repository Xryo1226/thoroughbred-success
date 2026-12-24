/* Shared, clock-driven presentation of the canonical national replay. */
(function(root){
'use strict';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const cutsOf=p=>p?(Array.isArray(p.cuts)&&p.cuts.length?p.cuts:[p]):[];
const cutDuration=p=>(p.stop-p.start)*15+44*45;
function presentationDuration(replay){return replay.durationMs+cutsOf(replay?.photo).reduce((sum,p)=>sum+cutDuration(p),0)}
function sample(replay,elapsed){
 const duration=replay.durationMs;let t=clamp(elapsed,0,duration),mode='',e=elapsed-duration;
 if(e>=0)for(const p of cutsOf(replay.photo)){
  const span=(p.stop-p.start)*15;
  if(e<span){t=p.start+e/15;mode='slow';break}
  if(e<span+34*45){t=p.stop;mode='freeze';break}
  if(e<span+44*45){t=Math.min(duration,p.stop+e-span-34*45);mode='runout';break}
  e-=cutDuration(p);
 }
 const frame=clamp(t/replay.intervalMs,0,replay.frames.length-1),i=Math.floor(frame),j=Math.min(i+1,replay.frames.length-1),f=frame-i;
 return {elapsed,replayTime:t,mode,phase:elapsed<0?'pre':elapsed>=presentationDuration(replay)?'goal':'race',points:replay.frames[i].map((xy,k)=>[xy[0]+(replay.frames[j][k][0]-xy[0])*f,xy[1]])};
}
// Find the crossing in the same interpolated replay data the renderer samples.
// Finish order is canonical; position data only chooses the exact visual frame.
function crossing(orderItem,game,duration){
 const idx=game?.roster?.findIndex(h=>h.num===orderItem.num)??-1;
 if(idx>=0&&game.intervalMs>0&&game.frames?.length){
  for(let i=1;i<game.frames.length;i++){
   const a=game.frames[i-1][idx]?.[0],b=game.frames[i][idx]?.[0];
   if(a<100&&b>=100)return clamp((i-1+(100-a)/(b-a))*game.intervalMs,0,duration);
  }
 }
 return clamp(orderItem.time*180,0,duration);
}
// All close contests for the first three placings (including 3rd versus 4th).
function photo(order,duration,game){
 const groups=[],times=order.map(h=>crossing(h,game,duration));
 for(let i=0;i<Math.min(3,order.length);i++)for(let j=i+1;j<order.length;j++){
  if((times[j]-times[i])/180>.160000001)break;
  let g=new Set([i,j]);
  for(let k=groups.length-1;k>=0;k--)if([...groups[k]].some(n=>g.has(n))){for(const n of groups[k])g.add(n);groups.splice(k,1)}
  groups.push(g);
 }
 const cuts=groups.map(g=>{const ranks=[...g].sort((a,b)=>a-b),stop=times[ranks[0]];return {start:Math.max(0,stop-225),stop,nums:ranks.map(i=>order[i].num)}}).sort((a,b)=>a.stop-b.stop);
 return cuts.length?{...cuts[0],cuts}:null;
}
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
