/* Display-only SVG optimizations for the shared national race painter. */
(function(root){
'use strict';
const data=new WeakMap(),info=new WeakMap(),zoom=new WeakMap();
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const levels=[8,6,4.5,3.25,2.3,1.6,1.1,.75,.5,.35];
// Keep a little room around the pack. Do not re-fit the first and last horse
// to exactly the same screen coordinates on every frame.
function cameraScale(track,spread,now){
 let z=zoom.get(track);
 const fit=Math.min(8,260/Math.max(32,spread));
 const choose=()=>levels.find(v=>v*Math.max(32,spread)<=224)||Math.min(.35,224/Math.max(32,spread));
 if(!z){const initial=spread<=30?8:choose();z={scale:initial,target:initial,at:now};zoom.set(track,z)}
 if(z.target*spread>244||z.target*spread<132&&z.target<8)z.target=spread<=30?8:choose();
 const dt=clamp(now-z.at,0,100);z.scale=Math.min(fit,z.scale+(z.target-z.scale)*(1-Math.exp(-dt/220)));z.at=now;
 return z.scale;
}
// The repeated marks used to inherit the pack's zoom. At steady cruise
// that can look stationary (identical marks entering each frame). Use a
// distance-driven visual rate independent of pack width, and distinguish
// every fifth post. The goal-line replay keeps its actual fixed camera.
function railMarks({leadM,leadX,replaying,scale}){
 const travel=leadM*(replaying?scale:3)-leadX+310;
 const first=Math.floor(travel/48),offset=travel-first*48;
 return Array.from({length:9},(_,i)=>({x:340-offset-i*48,major:((first-i)%5+5)%5===0}));
}
// Cosmetic gait, never used for position, order, lane or timing.
function strideOffset(x,dist){const metres=x.pos*dist/100;return Math.sin(metres*.31+x.num*1.7)*1.15*clamp(metres/12,0,1)}

function attr(node,key,value){const v=String(value);if(node.getAttribute(key)!==v)node.setAttribute(key,v)}
function path(doc,parent,attrs){const p=doc.createElementNS('http://www.w3.org/2000/svg','path');for(const [k,v] of Object.entries(attrs))attr(p,k,v);parent.append(p);return p}
function ground(node,{bend,leadX,leadM,scale,goalX,surface,replaying}){
 let state=data.get(node);
 if(!state){node.replaceChildren();const doc=node.ownerDocument;state={road:path(doc,node,{}),rail:path(doc,node,{fill:'none',stroke:'white','stroke-width':3}),ticks:path(doc,node,{stroke:'#fff',opacity:'.45',fill:'none'}),goal:path(doc,node,{stroke:'white','stroke-width':3,fill:'none'})};data.set(node,state)}
 attr(state.road,'d',`M0 ${30+bend(0)} Q170 ${30+bend(170)-10} 340 30 L340 168 Q170 ${168+bend(170)-10} 0 ${168+bend(0)}Z`);
 attr(state.road,'fill',surface==='ダート'?'#bd976a':'#70a65b');
 attr(state.rail,'d',`M0 ${168+bend(0)} Q170 ${168+bend(170)-10} 340 168`);
 let marks='';for(const {x,major} of railMarks({leadM,leadX,replaying,scale})){const length=major?18:12;marks+=`M${x} ${31+bend(x)}v${length} M${x} ${167-length+bend(x)}v${length} `}
 attr(state.ticks,'d',marks);attr(state.goal,'d',goalX<=340?`M${goalX} 30v138`:'');
}
function infoDue(track,now,mode){const prev=info.get(track);if(!prev||prev.mode!==mode||now-prev.at>=45){info.set(track,{at:now,mode});return true}return false}
const api={ground,infoDue,cameraScale,railMarks,strideOffset};if(typeof module==='object'&&module.exports)module.exports=api;else root.TSNationSmooth60=api;
})(typeof window==='object'?window:{});
