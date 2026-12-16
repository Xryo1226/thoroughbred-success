/* Display-only SVG optimizations for the shared national race painter. */
(function(root){
'use strict';
const data=new WeakMap(),info=new WeakMap(),mod=n=>((n%48)+48)%48;
function attr(node,key,value){const v=String(value);if(node.getAttribute(key)!==v)node.setAttribute(key,v)}
function path(doc,parent,attrs){const p=doc.createElementNS('http://www.w3.org/2000/svg','path');for(const [k,v] of Object.entries(attrs))attr(p,k,v);parent.append(p);return p}
function ground(node,{bend,leadX,leadM,scale,goalX,surface,replaying}){
 let state=data.get(node);
 if(!state){node.replaceChildren();const doc=node.ownerDocument;state={road:path(doc,node,{}),rail:path(doc,node,{fill:'none',stroke:'white','stroke-width':3}),ticks:path(doc,node,{stroke:'#fff',opacity:'.45',fill:'none'}),goal:path(doc,node,{stroke:'white','stroke-width':3,fill:'none'}),offset:0,last:null};data.set(node,state)}
 // The old expression multiplies all travelled metres by the *current* zoom.
 // Integrate only the actual distance moved to prevent fence jitter when zoom changes.
 const prev=state.last,delta=prev?leadM-prev.leadM:0;
 state.offset=prev&&prev.replaying===replaying&&delta>=-0.01&&delta<60?mod(state.offset+delta*(prev.scale+scale)/2-(leadX-prev.leadX)):mod(340-leadX+leadM*scale);
 state.last={leadM,leadX,scale,replaying};
 attr(state.road,'d',`M0 ${30+bend(0)} Q170 ${30+bend(170)-10} 340 30 L340 168 Q170 ${168+bend(170)-10} 0 ${168+bend(0)}Z`);
 attr(state.road,'fill',surface==='ダート'?'#bd976a':'#70a65b');
 attr(state.rail,'d',`M0 ${168+bend(0)} Q170 ${168+bend(170)-10} 340 168`);
 let marks='';for(let i=0;i<8;i++){const x=340-state.offset-i*48;marks+=`M${x} ${31+bend(x)}v12 M${x} ${155+bend(x)}v12 `}
 attr(state.ticks,'d',marks);attr(state.goal,'d',goalX<=340?`M${goalX} 30v138`:'');
}
function infoDue(track,now,mode){const prev=info.get(track);if(!prev||prev.mode!==mode||now-prev.at>=45){info.set(track,{at:now,mode});return true}return false}
const api={ground,infoDue};if(typeof module==='object'&&module.exports)module.exports=api;else root.TSNationSmooth60=api;
})(typeof window==='object'?window:{});
