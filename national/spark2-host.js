/* Same-document national test overlay. The original game owns all audio. */
(function(root){
'use strict';
function createHost({win,doc,music,recover,sound,createRaceView,preload}){
 let frame=null,menu=null,previousFocus=null,previousInert=false,view=null,viewId=null,previousMenuVisibility='';
 const owns=child=>!!frame&&frame.contentWindow===child;
 const scene=k=>{if(k==='menu')music('title');else if(k==='race')music('race');recover()};
 const unmount=()=>{view?.close();view=null;viewId=null;if(frame){frame.style.visibility='';frame.style.pointerEvents=''}};
 const restore=()=>{if(!frame)return;unmount();const old=frame;frame=null;old.remove();if(menu){menu.inert=previousInert;if(menu.style)menu.style.visibility=previousMenuVisibility;menu=null}if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});previousFocus=null;music('title');recover()};
 const historyKey='tsNational57';
 const close=child=>{if(!owns(child))return;restore();if(win.history.state?.[historyKey])win.history.back()};
 const api={owns,mount(child,payload){if(!owns(child)||!createRaceView)return false;if(viewId!==payload.race.id){unmount();let finished=false;view=createRaceView({...payload,onGoal:perf=>{finished=true;if(owns(child)){frame.style.visibility='';if(perf)child.tsNationalRacePerf={...perf,raceId:payload.race.id}}}});viewId=payload.race.id;if(view&&!finished){frame.style.visibility='hidden';frame.style.pointerEvents='none'}}return !!view},frame(child,data){if(owns(child)&&view)view.update(data)},unmount(child){if(owns(child))unmount()},scene(child,k){if(owns(child))scene(k)},effect(child,k){if(!owns(child))return;recover();sound(({click:'click',confirm:'up',start:'fanfare',goal:'gain',win:'win',rankUp:'fanfare',rankDown:'warn'})[k]||'click')},recover(child){if(owns(child))recover()},close};
 win.addEventListener('popstate',()=>{if(frame&&!win.history.state?.[historyKey])restore()});
 function open(){
  if(frame)return;
  scene('menu');preload?.();previousFocus=doc.activeElement;menu=doc.getElementById('vs117');previousInert=!!menu?.inert;if(menu){menu.inert=true;previousMenuVisibility=menu.style?.visibility||'';if(menu.style)menu.style.visibility='hidden'}
  frame=doc.createElement('iframe');frame.id='tsNationalFrame57';frame.title='全国オンライン対戦';frame.setAttribute('allow','autoplay');frame.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;display:block;background:#e8ede5;z-index:2147483646';
  frame.addEventListener?.('load',()=>{if(frame&&frame.contentWindow?.TSCloudRankClientVersion!==5){restore();win.alert?.('全国戦の更新を確認できません。通信を確認して再読み込みしてください。')}});
  frame.src='national/spark2.html?v=11067-blaze1&embed=1';doc.body.append(frame);
  try{if(!win.history.state?.[historyKey])win.history.pushState({...win.history.state,[historyKey]:true},'',win.location.href)}catch{}
 }
 return {api,open,restore};
}
if(typeof module==='object'&&module.exports)module.exports={createHost};
else root.tsNationalHostFactory57=createHost;
})(typeof window==='object'?window:{});
