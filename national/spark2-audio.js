(()=>{'use strict';
// The VS menu keeps its unlocked audio context alive while this same-origin frame is open.
let host=null;try{if(window.parent!==window&&window.parent.tsNationalHost57?.owns(window))host=window.parent.tsNationalHost57}catch{}
if(host){
 const played=new Set();
 window.tsNationalAudio={exit(){host.close(window)},mount(p){return host.mount?.(window,p)},frame(p){host.frame?.(window,p)},unmount(){host.unmount?.(window)},scene(k){host.scene(window,k)},effect(k){host.effect(window,k)},once(id){if(played.has(id))return;played.add(id);host.effect(window,id.split('-').at(-1))}};
 // Leave the frame, not the game document. Do not reset the host's audio on frame unload.
 document.addEventListener('click',e=>{
  const back=e.target.closest('[data-vs-return]');if(back){e.preventDefault();host.close(window);return}
  const b=e.target.closest('button');if(b&&!b.disabled)host.effect(window,'click');
 },true);
 document.addEventListener('pointerdown',()=>host.recover(window),true);
 host.scene(window,'menu');
 return;
}
const tracks={menu:'../maou_bgm_orchestra14.mp3',race:'../maou_bgm_karaoke_30_toge.mp3'};
let prefs={bgm:30,se:80};try{Object.assign(prefs,JSON.parse(localStorage.getItem('thoroughbred-success-1-audio')||'{}'))}catch{}
const level=k=>Math.max(0,Math.min(1,(Number(prefs[k])||0)/100));
let ctx,gain,source,playing='',scene='menu',unlocked=false,epoch=0;const buffers=new Map(),played=new Set();
function stop(){epoch++;if(source){try{source.stop()}catch{}source=null}playing=''}
function init(){if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{ctx=new C();gain=ctx.createGain();gain.gain.value=level('bgm');gain.connect(ctx.destination)}catch{return}}unlocked=true;if(ctx.state!=='running')ctx.resume().catch(()=>{});music()}
async function music(){if(!ctx||!unlocked||document.hidden||!level('bgm')||playing===scene&&source)return;
 const k=scene;stop();const ticket=epoch;
 try{if(!buffers.has(k)){const p=fetch(tracks[k]).then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()}).then(b=>ctx.decodeAudioData(b));buffers.set(k,p);p.catch(()=>buffers.delete(k))}
 const b=await buffers.get(k);if(ticket!==epoch||document.hidden||scene!==k)return;source=ctx.createBufferSource();source.buffer=b;source.loop=true;source.connect(gain);gain.gain.value=level('bgm');source.start();playing=k}catch{}
}
function effect(kind){if(!ctx||!unlocked||!level('se')||document.hidden)return;const notes={click:[76],confirm:[64,69,72],start:[60,60,67,72],goal:[67,72],win:[60,64,67,72,76],rankUp:[60,64,67,72,76],rankDown:[67,64,60]}[kind]||[72];notes.forEach((note,i)=>{try{const o=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime+i*.105;o.type='triangle';o.frequency.value=440*2**((note-69)/12);g.gain.setValueAtTime(.09*level('se'),at);g.gain.exponentialRampToValueAtTime(.0001,at+.17);o.connect(g).connect(ctx.destination);o.start(at);o.stop(at+.18)}catch{}})}
window.tsNationalAudio={scene(k){if(!tracks[k])return;if(scene!==k){scene=k;stop()}music()},effect,once(id){if(played.has(id))return;played.add(id);effect(id.split('-').at(-1))}};
document.addEventListener('pointerdown',init,true);document.addEventListener('click',e=>{init();if(e.target.closest('button')&&!e.target.closest('button').disabled)effect('click')},true);document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else if(unlocked){ctx?.resume().catch(()=>{});music()}});window.addEventListener('pagehide',stop);
})();
