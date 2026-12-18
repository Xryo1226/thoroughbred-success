(function(root){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rpRange=(a,b)=>{const low=Math.max(0,Math.floor((Math.min(a,b)-25)/100)*100),high=Math.min(1000000,Math.max(low+100,Math.ceil((Math.max(a,b)+25)/100)*100));return [low,high]};
function plan(h){const cls=['C3','C2','C1','B2','B1','A2','A1'],change=Math.sign(cls.indexOf(h.afterClass)-cls.indexOf(h.beforeClass));return {change,cp:change?[h.beforeCp,change>0?100:0,h.afterCp]:[h.beforeCp,h.afterCp],rp:[h.beforeRp,h.afterRp],rpRange:rpRange(h.beforeRp,h.afterRp)}}
const fmt=n=>Math.round(n).toLocaleString('ja-JP'),signed=n=>n>0?'+'+n:String(n),direction=n=>n>0?'nr-up':n<0?'nr-down':'nr-neutral';
const node=(tag,c='',text='')=>{const x=document.createElement(tag);x.className=c;x.textContent=text;return x};
function gauge(label,values,range,delta,animated){
 const box=node('div','nr-gauge'),top=node('div','nr-gauge-top'),value=node('b','nr-gauge-value'),track=node('div','nr-gauge-track'),fill=node('div','nr-gauge-fill '+direction(delta)),foot=node('div','nr-gauge-foot');
 top.append(node('span','',label),value,node('strong',direction(delta),signed(delta)));track.append(fill);foot.append(node('span','',fmt(range[0])),node('span','',fmt(range[1])));box.append(top,track,foot);
 const draw=v=>{value.textContent=fmt(v);fill.style.transform='scaleX('+clamp((v-range[0])/Math.max(1,range[1]-range[0]),0,1)+')'};
 draw(animated?values[0]:values.at(-1));return{box,draw}
}
function card(h,{animate=false,rankSound=()=>{}}={}){
 const p=plan(h),motion=animate&&!root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
 const box=node('div','nr-result nr-result-detailed'),title=node('h2','',h.place+'着　'+h.name),cls=node('div','nr-class-result '+(p.change>0?'promote':p.change<0?'demote':''));
 const label=p.change>0?'CLASS UP!':p.change<0?'CLASS DOWN':'クラス維持';
 cls.append(node('small','',label),node('b','',p.change?h.beforeClass+' → '+h.afterClass:h.afterClass));if(h.instantPromotion)cls.append(node('small','','特別競走優勝・即昇格'));
 if(motion&&p.change)cls.classList.add('nr-class-wait');
 const cp=gauge('CP クラスポイント',p.cp,[0,100],h.cpDelta,motion),rp=gauge('RP レーティング',p.rp,p.rpRange,h.rpDelta,motion),tp=node('div','nr-result-tp');tp.append(node('span','','獲得TP'),node('b',direction(h.tpDelta),signed(h.tpDelta)));
 box.append(title,cls,cp.box,rp.box,tp);
 if(motion){let start=null,announced=false;const ease=t=>1-Math.pow(1-clamp(t,0,1),3),lerp=(a,b,t)=>a+(b-a)*ease(t);
  function frame(t){if(!box.isConnected)return;if(start===null)start=t;const elapsed=t-start;
   rp.draw(lerp(p.rp[0],p.rp[1],elapsed/850));
   if(p.change){if(elapsed<850)cp.draw(lerp(p.cp[0],p.cp[1],elapsed/850));else {if(!announced){announced=true;cls.classList.remove('nr-class-wait');cls.classList.add('nr-class-reveal');rankSound(p.change>0?'rankUp':'rankDown')}cp.draw(elapsed<1050?p.cp[1]:lerp(p.cp[1],p.cp[2],(elapsed-1050)/450))}}
   else cp.draw(lerp(p.cp[0],p.cp[1],elapsed/850));
   if(elapsed<(p.change?1500:850))root.requestAnimationFrame(frame);
  }root.requestAnimationFrame(frame)
 }else if(animate&&p.change)rankSound(p.change>0?'rankUp':'rankDown');
 return box
}
const api={plan,rpRange,card};if(typeof module==='object'&&module.exports)module.exports=api;else root.TSSparkResults=api;
})(typeof window==='object'?window:{});
