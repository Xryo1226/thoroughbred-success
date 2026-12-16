/* Generated from race-engine.cjs and rank-core.cjs. Test-only client calculation. */
(()=>{
'use strict';
// TS v1.10.53 race engine, extracted into a per-race seeded closure.
const jNames197=['朝倉 悠斗','藤原 健太','武田 豊樹','北村 誠','桜井 蓮','水野 翔','高瀬 直樹','神谷 大輔','白石 陸','森川 智也','松本 海斗','小野寺 修','石田 蒼','山岸 遼','西村 和也','長谷川 勇','川島 颯太','岡田 亮','三浦 慎一','中原 哲也','吉岡 陽','平野 拓海','大沢 真司','宮本 隆','佐伯 樹','相沢 俊','杉山 祐介','黒川 雅人','新井 仁','遠藤 隼人','木下 学','片山 英治','安藤 湊','井上 圭','坂本 浩二','岩田 勝彦','原田 光','小林 玲','田辺 章','堀内 正人'];
const courses065={東京:{芝:[1400,1600,1800,2000,2300,2400,2500,3400],ダート:[1300,1400,1600,2100]},中山:{芝:[1200,1600,1800,2000,2200,2500,3600],ダート:[1200,1800,2400,2500]},京都:{芝:[1200,1400,1600,1800,2000,2200,2400,3000,3200],ダート:[1200,1400,1800,1900]},阪神:{芝:[1200,1400,1600,1800,2000,2200,2400,2600,3000,3200],ダート:[1200,1400,1800,2000]},中京:{芝:[1200,1400,1600,2000,2200],ダート:[1200,1400,1800,1900]},新潟:{芝:[1000,1200,1400,1600,1800,2000,2200,2400],ダート:[1200,1800,2500]},福島:{芝:[1200,1800,2000,2600],ダート:[1150,1700,2400]},小倉:{芝:[1200,1700,1800,2000,2600],ダート:[1000,1700,2400]},札幌:{芝:[1200,1500,1800,2000,2600],ダート:[1000,1700,2400]},函館:{芝:[1200,1800,2000,2600],ダート:[1000,1700,2400]},大井:{ダート:[1000,1200,1400,1500,1600,1650,1700,1800,2000,2400,2600]}};
Object.assign(courses065,{門別:{ダート:[1000,1200,1500,1600,1700,1800,2000]},園田:{ダート:[820,1230,1400,1700,1870,2400]},川崎:{ダート:[900,1400,1500,1600,2000,2100]},船橋:{ダート:[1000,1200,1500,1600,1700,1800,2200,2400]},浦和:{ダート:[800,1300,1400,1500,1600,2000]},盛岡:{ダート:[1000,1200,1400,1600,1800,2000]},名古屋:{ダート:[920,1500,1700,2000,2100]}});
const blue065=['右回り○','左回り○','小回り○','大回り○','急坂○','平坦○','洋芝○','道悪○','スタート○','二の脚○','折り合い○','末脚○','持続力○','大舞台○','勝負根性○','内枠○','外枠○','コーナー○'];
const red065=['右回り×','左回り×','小回り×','大回り×','急坂×','平坦×','洋芝×','道悪×','出遅れ癖','掛かり癖','揉まれ弱い','大舞台×','内枠×','外枠×','コーナー×'];
const gold065=[...Object.keys(courses065).map(k=>k+'巧者'),'異次元の末脚','無尽蔵の体力','驚異の勝負根性','逃走劇','高速巡航','捲りの達人','大舞台の鬼','道悪の鬼','ロケットスタート','自在の脚'];
const styles=['逃げ','先行','差し','追込'];
const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
function simulate(entries,condition,seed,special=false,replayStep=3){
let state=seed>>>0; const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}; const rnd=(a,b)=>a+random()*(b-a);
function course195(r){let n=r[0],venue=r[9]||({'フェブラリーS':'東京','弥生賞':'中山','スプリングS':'中山','高松宮記念':'中京','大阪杯':'阪神','青葉賞':'東京','桜花賞':'阪神','皐月賞':'中山','天皇賞春':'京都','NHKマイルC':'東京','オークス':'東京','日本ダービー':'東京','安田記念':'東京','宝塚記念':'阪神','帝王賞':'大井','札幌記念':'札幌','神戸新聞杯':'阪神','スプリンターズS':'中山','凱旋門賞':'ロンシャン','秋華賞':'京都','菊花賞':'京都','天皇賞秋':'東京','エリザベス女王杯':'京都','マイルCS':'京都','ジャパンC':'東京','チャンピオンズC':'中京','朝日杯FS':'阪神','有馬記念':'中山','ホープフルS':'中山','東京大賞典':'大井'}[n]||'');let straight=r[4]===1000&&/新潟/.test(n+venue);return {venue,straight,left:/東京|新潟|中京/.test(n+venue),long:/東京|新潟/.test(n+venue)? .25:.18,hill:/中山|阪神|東京|中京/.test(n+venue)}}
function step195(xs,r,f,pace,tick){
 const c=course195(r),d=r[4],dt=.25,old=xs.map(x=>({x,pos:x.pos,lane:x.lane})),lead=Math.max(...old.map(y=>y.pos))*d/100;
 for(const x of xs){if(x.finish!==null)continue;const i=Math.max(0,styles.indexOf(x.style)),p=x.pos*d/100,t=p/d;
 if(!x.abilities)x.abilities=x.h?Array.from({length:6},(_,k)=>cl(x.base+Math.sin((x.h.id+1)*17+k*31)*12,15,120)):[...s.stats];
 const [sp,st,acc,pow,grit,mental]=effective065(x,r,f,t).map(v=>v*(1+weight109(x.dream?0:x.h?x.h.age:s.age,r))),condition=x.dream?x.condition:x.h?0:x.base-s.stats.reduce((a,b)=>a+b,0)/6;
 if(!x.engine){x.engine=true;x.velocity=0;x.kickAt=cl([550,530,490,470][i]+(st-65)*3+rnd(-100,100)+(x.judge||0)*8,220,Math.min(950,d*.65));x.form=rnd(-raceForm115,raceForm115);x.gateDelay=random()<cl(.02+Math.pow(Math.max(0,100-mental)/80,1.7)*.34,.02,.55)?rnd(.4,1.5):0;x.gateDelay=gate065(x,r,x.gateDelay);x.startLoss=x.gateDelay*3;x.hot=random()<cl(.02+Math.pow(Math.max(0,100-mental)/80,1.7)*.36,.02,.6);x.reserve=cl(100+rnd(-10,10)+(st-70)*.85,55,140);}
 const delta=d-(x.h?x.h.dist:s.dist),adapt=x.dream?(x.h.adapt||0)*100:x.h?0:(s.adapt||0)*100,over=Math.max(0,delta-adapt-200)/1000,under=Math.max(0,-delta-adapt-200)/1000,wrong=x.h||s;
 const remaining=d-p,late=remaining<=x.kickAt,phase=cl((d-x.kickAt-p)/Math.max(1,d-x.kickAt),0,1),gap=lead-p;
 const cruise=15.6+(pace==='ハイ'?.65:pace==='スロー'?-.65:0)+(d<=1400?.6:d>=2600?-.45:0);
 const desiredGap=[0,3.5,8,11][i]*cl(t*7,0,1);let target=cruise+cl((gap-desiredGap)*.32,-1.8,1.6)+(sp+condition-70)*.011+x.form*.25;
 if(late){const burst=cl((x.kickAt-remaining)/70,0,1),sustain=cl(1-Math.max(0,x.kickAt-remaining-180-(st-60)*5)/550,.15,1);target=cruise+1.25+(sp+condition-70)*.022+(acc-70)*(pace==='スロー'?.028:.012)+burst*(1.8+(i===3?.25:0))*sustain+x.form+[.15,.40,.58,.65][i]+(pace==='スロー'?([.25,.20,.03,-.12][i]):pace==='ハイ'?([-.12,-.03,.24,.38][i]):0);}
 const resistance=(r[3]==='ダート'?1.65:0)+(['重','不良'].includes(f.going)?1.8:f.going==='稍重'?.2:0)+(c.hill&&remaining<250?.65:0);const loss=resistance*cl(1.8-pow/70,.15,1.5);x.powerLoss=(x.powerLoss||0)+loss*dt;target+=coursePace065(c,t,i,acc,pow);target-=loss+(.8*surfacePenalty45(wrong,r[3]))+under*(t<.3?.5:.22)+over*.22;
 const cost=(.40+Math.pow(Math.max(0,x.velocity)/16,3)*.34)*(1+over*.24)*(late?1.65:1)*(pace==='ハイ'&&i<2?1.18:1)*(i>=2&&!late?.98:1);x.reserve-=cost*dt*1050/d*Math.pow(d/1600,.85)*cl(1-(st-70)*.012,.60,1.5)*reserve065(x,r); if(x.hot)x.reserve-=cost*dt*1050/d*.65; x.stamina=cl(x.reserve,0,100);
 target-=cl((35-x.reserve)*.035,0,2.2)*cl(1-(grit-70)*.005,.7,1.3);
 const blocked=old.some(y=>y.x!==x&&y.x.finish===null&&y.lane===x.lane&&y.pos>x.pos&&(y.pos-x.pos)*d/100<2.2);if(blocked){const free=[x.lane+1,x.lane-1].find(l=>l>=0&&l<5&&!old.some(y=>y.x!==x&&y.lane===l&&Math.abs(y.pos-x.pos)*d/100<3));if(free!==undefined&&random()<.45+mental*.004)x.lane=free;else target-=.45+Math.max(0,80-mental)*.012;}
 if(late&&old.some(y=>y.x!==x&&y.x.finish===null&&Math.abs(y.pos-x.pos)*d/100<2)){target+=cl((grit-70)*.024,-.55,.65)*cl(x.reserve/20,0,1);x.duels=(x.duels||0)+1;}
 target+=Math.sin(t*18+x.num)*.16+rnd(-.18,.18);target=cl(target,11.8,22);if(tick*dt<x.gateDelay)target=0;const a=cl(.8+acc*.018,1,3);x.velocity+=cl(target-x.velocity,-3*dt,a*dt);const step=Math.max(.00001,x.velocity*dt/d*100);x.pos+=step;if(x.pos>=100)x.finish=tick-(x.pos-100)/step;
 }
 for(const [key,point] of [['midRank',50],['rank800',100*(1-800/d)],['rank400',100*(1-400/d)],['rank200',100*(1-200/d)]]){if(xs[0][key]||!xs.some(x=>x.pos>=point))continue;const first=old.filter(y=>y.x.pos>=point).map(y=>cl((point-y.pos)/Math.max(.00001,y.x.pos-y.pos),0,1));const frac=Math.min(...first);old.map(y=>({x:y.x,p:y.pos+(y.x.pos-y.pos)*frac})).sort((a,b)=>b.p-a.p).forEach((y,i)=>y.x[key]=i+1);}
}
const courseBase065=course195;course195=function(r){let c=courseBase065(r),v=c.venue;c.small=['中山','福島','小倉','函館','札幌'].includes(v)||(v==='阪神'&&[1200,1400,2000,2200].includes(r[4]));c.large=!!v&&!c.small;c.left=c.left||(v==='大井'&&r[4]===1650);c.hill=c.hill||v==='中京';c.turf=['札幌','函館'].includes(v)&&r[3]==='芝';c.down=v==='京都';return c};
function active065(x){return x.h?(x.h.skills||[]):[]}
function courseKeys065(c,f){return [c.straight||!c.venue?null:c.left?'左回り':'右回り',c.straight?null:c.small?'小回り':c.large?'大回り':null,c.venue?c.hill?'急坂':'平坦':null,c.turf?'洋芝':null,['重','不良'].includes(f?.going)?'道悪':null].filter(Boolean)}
function courseFit065(h,r,f){let c=course195(r),a=h.skills||[];return cl(courseKeys065(c,f).reduce((n,k)=>n+(a.includes(k+'○')?2:0)-(a.includes(k+'×')?3:0),0)+(a.includes(c.venue+'巧者')?5:0),-10,10)}
function effective065(x,r,f,t){let a=active065(x),c=course195(r),v=[...x.abilities],late=t>.72,corner=!c.straight&&t>.45&&t<.82,add=(i,n)=>v[i]+=n,has=k=>a.includes(k),fit=courseFit065({skills:a},r,f);add(0,fit*.55);add(2,fit*.5);if(c.hill&&late)add(3,fit*.4);if(has('二の脚○')&&t<.25)add(2,5);if(has('末脚○')&&late)add(2,5);if(has('末脚の鬼')&&late)add(2,7);if(has('異次元の末脚')&&late)add(2,9);if(has('持続力○'))add(1,4);if(has('無尽蔵の体力'))add(1,7);if(has('勝負根性○'))add(4,4);if(has('不屈の闘志')||has('驚異の勝負根性'))add(4,7);if(has('大舞台○')&&r[2]==='特別')add(5,5);if(has('大舞台×')&&r[2]==='特別')add(5,-7);if(has('大舞台の鬼')&&r[2]==='特別')add(0,5);if(has('逃走劇')&&x.style==='逃げ')add(0,6);if(has('高速巡航')&&!late)add(0,5);if(has('捲りの達人')&&corner&&['差し','追込'].includes(x.style))add(2,8);if((has('道悪の鬼')||has('道悪巧者'))&&['重','不良'].includes(f.going))add(3,8);if(has('自在の脚'))add(5,5);if(has('折り合い○'))add(5,3);if(has('揉まれ弱い'))add(5,-6);if(corner)add(2,(has('コーナー○')?5:0)-(has('コーナー×')?6:0));if(x.frame<=3)add(0,(has('内枠○')?3:0)-(has('内枠×')?4:0));if(x.frame>=6)add(0,(has('外枠○')?3:0)-(has('外枠×')?4:0));if(has('砂上の覇者')&&r[3]==='ダート'){add(3,8);add(0,3)}if(has('電光石火')&&r[4]<=1400){add(0,5);if(t<.25)add(2,7)}if(has('豪脚一閃')&&r[4]>=1500&&r[4]<=1800&&t>=1-400/r[4])add(2,9);return v.map((n,i)=>cl(n,x.abilities[i]-12,x.abilities[i]+12))}
function gate065(x,r,v){let a=active065(x);if(a.includes('出遅れ癖')&&random()<.18)v=Math.max(v,.55);if(a.includes('スタート○'))v*=.65;if(a.includes('ロケットスタート'))v*=.35;return v}
function reserve065(x,r){let a=active065(x);return cl(1-(a.includes('折り合い○')?.025:0)-(a.includes('無尽蔵の体力')?.045:0)+(a.includes('掛かり癖')?.065:0),.92,1.1)}
function coursePace065(c,t,i,acc,pow){return (c.small&&t>.45&&t<.82?(i<2?.12:-.08)+(acc-60)*.002:0)+(c.long>.2&&t>.82?(acc-60)*.004:0)+(c.down&&t>.55&&t<.75?.12:0)}
const course108=course195;course195=function(r){let c=course108(r);if(['門別','園田','川崎','船橋','浦和','盛岡','名古屋'].includes(c.venue)){c.left=['川崎','船橋','浦和','盛岡'].includes(c.venue);c.small=['園田','川崎','浦和','名古屋'].includes(c.venue);c.large=!c.small;c.long=c.small?.16:.20;c.hill=c.venue==='盛岡'}return c};
function weight109(age,r){if(age!==3||r[5]!==3||r[7]||r[1]<21)return 0;let m=Math.ceil(r[1]/4);return m<=7?.07:m<=9?.06:m===10?.05:.04}
function surfaceLevel45(h){if(h?.surface==='万能')return 4;return Math.max(0,Math.min(4,Math.floor(Number(h?.surfaceAdapt45)||0)))}
function surfaceLabel45(h,fallback='芝'){return surfaceLevel45(h)>=4?'万能':h?.surface||fallback}
function surfacePenalty45(h,surface){if(surfaceLabel45(h)===surface||surfaceLevel45(h)>=4)return 0;return (4-surfaceLevel45(h))/4}
function jockey196(i){i=Number.isFinite(i)?i:0;let tier=i%4;return {id:i,name:jNames197[i],tier,style:styles[(i+Math.floor(i/4))%4],dist:[1200,1600,2000,2400,3000][Math.floor(i/4)%5],skill:55+tier*10+(i*7%13)}}
const raceForm115=1.25;
function pace115(stylesIn,random=random){let n=stylesIn.length||1,e=stylesIn.filter(x=>x==='逃げ').length,f=stylesIn.filter(x=>x==='先行').length;let pressure=(e+.35*f)*18/n+(random()-.5)*1.6;return pressure>=5?'ハイ':pressure<2.7?'スロー':'平均'}
function plan067(xs,r,f,pace){
 const frames=[xs.map(x=>[0,x.lane])];let t=0;
 while(xs.some(x=>x.finish===null)&&t<5000){step195(xs,r,f,pace,++t);frames.push(xs.map(x=>[Math.min(100,x.pos),x.lane]));}
 const order=[...xs].sort((a,b)=>a.finish-b.finish),first=order[0].finish;
 const c=course195(r),d=r[4],speed=(r[3]==='ダート'?16.1:16.9)-(d>=2400?.45:0)-(c.hill?.12:0)-(['重','不良'].includes(f.going)?.45:f.going==='稍重'?.15:0);
 const baseline=cl(first*.25,d/(speed+1.1)+1,d/(speed-1.1)+2)*4;
 let last=baseline;order.forEach((x,i)=>{if(i){let raw=Math.max(0,(x.finish-order[i-1].finish)*.25);last+=4*(raw<=.2?raw:.2+1.65*Math.log1p((raw-.2)/2.5));}x.displayFinish067=last;});
 return {xs,frames,end:Math.ceil(last)+14,first,baseline,d,last};
}
function replayClock1021(p,t){
 const knots=[{raw:0,shown:0},...p.xs.map(x=>({raw:x.finish,shown:x.displayFinish067})).sort((a,b)=>a.shown-b.shown)];
 for(let i=1;i<knots.length;i++){const a=knots[i-1],b=knots[i];if(t<=b.shown&&b.shown>a.shown)return a.raw+(b.raw-a.raw)*cl((t-a.shown)/(b.shown-a.shown),0,1);}
 return knots[knots.length-1].raw+Math.max(0,t-knots[knots.length-1].shown);
}
function view067(p,t){const clock=replayClock1021(p,t);return p.xs.map((x,i)=>{let at=cl(clock,0,x.finish),j=Math.floor(at),k=Math.min(p.frames.length-1,j+1),v=p.frames[Math.min(j,p.frames.length-1)][i],w=p.frames[k][i];let pos=v[0]+(w[0]-v[0])*(at-j);if(clock>=x.finish)pos=100+Math.max(0,clock-x.finish)*.25*cl(x.velocity||16,11.8,22)/p.d*100;else if(k>=x.finish&&j<x.finish)pos=v[0]+(100-v[0])*cl((at-j)/(x.finish-j),0,1);return {...x,pos,lane:v[1]};});}

 const r=[special?'全国特別':'全国ランク戦',0,special?'特別':'条件',condition.surface,condition.dist,entries.length,0,0,0,condition.venue],f={going:condition.going};
 const shuffled=entries.slice().sort((a,b)=>a.uid<b.uid?-1:a.uid>b.uid?1:0);
 for(let i=shuffled.length-1;i>0;i--){let j=Math.floor(random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
 const xs=shuffled.map((e,i)=>{
   const p=e.snapshot,j=jockey196(e.jockey),combo=p.combos?.[e.jockey]||0,bonus=(j.skill-65)*.075+(j.style===e.style?1.6:0)+(Math.abs(j.dist-r[4])<=400?1:0)+Math.min(3,combo*.25)+(j.tier===0?Math.min(1.5,combo*.08):0);
   return {dream:true,h:{...p,id:i},n:p.name,num:i+1,frame:Math.min(8,Math.floor(i*8/entries.length)+1),style:e.style,abilities:p.stats,condition:bonus+p.mastery*.45,judge:bonus,base:p.stats.reduce((a,b)=>a+b,0)/6,pos:0,stamina:100,finish:null,lane:i%5};
 });
 const pace=pace115(xs.map(x=>x.style),random),replay=plan067(xs,r,f,pace);
 if(xs.some(x=>!Number.isFinite(x.finish)||!Number.isFinite(x.displayFinish067)))throw Error('Race simulation did not finish');
 // 45ms full-resolution view for national multi-entry races. Keep old consumers
 // and the canonical settlement deadline compatible with the former 135ms grid.
 const frames=[],ticks=replayStep===1?1:3,end=Math.ceil(replay.end/3)*3;
 if(ticks===1){
   for(let t=0;t<=end;t++)frames.push(view067(replay,Math.min(t,replay.end)).map(x=>[x.pos,x.lane]));
 }else{
   for(let t=0;t<=replay.end;t+=ticks)frames.push(view067(replay,t).map(x=>[Math.round(Math.min(104,x.pos)*100)/100,x.lane]));
   if(replay.end%ticks)frames.push(view067(replay,replay.end).map(x=>[Math.round(Math.min(104,x.pos)*100)/100,x.lane]));
 }
 const order=[...xs].sort((a,b)=>a.finish-b.finish||a.num-b.num).map((x,i)=>({uid:shuffled[x.num-1].uid,horseId:shuffled[x.num-1].horseId,num:x.num,place:i+1,name:x.n,time:Math.round(x.displayFinish067*.25*100)/100}));
 return {pace,frames,intervalMs:ticks*45,durationMs:end*45,roster:xs.map(x=>({uid:shuffled[x.num-1].uid,horseId:shuffled[x.num-1].horseId,num:x.num,frame:x.frame,name:x.n,style:x.style})),order};
}
window.TSSparkEngine={simulate,courses:courses065,jockeyNames:jNames197,styles,allowedSkills:[...blue065,...red065,...gold065,'末脚の鬼','不屈の闘志','道悪巧者','砂上の覇者','電光石火','豪脚一閃']};

})();
(()=>{
'use strict';
const {courses,styles,jockeyNames,allowedSkills}=window.TSSparkEngine;
const CLASSES=Object.freeze(['C3','C2','C1','B2','B1','A2','A1']);
const BASE={
  8:{cp:[25,15,8,2,-2,-8,-15,-25],rp:[24,16,8,3,-3,-8,-16,-24],tp:[24,12,8,4,2]},
  12:{cp:[30,20,12,8,4,1,-1,-4,-8,-12,-20,-30],rp:[32,23,16,10,5,2,-2,-5,-10,-16,-23,-32],tp:[36,18,12,6,3]},
  18:{cp:[40,25,18,12,8,5,3,1,0,0,-1,-3,-5,-8,-12,-18,-25,-40],rp:[40,30,25,20,16,12,8,4,0,0,-4,-8,-12,-16,-20,-25,-30,-40],tp:[54,27,18,9,5]}
};
const TP_MULT=[1,1.2,1.4,1.7,2,2.5,3];
const GONG=['良','稍重','重','不良'];
const ROUND_MS=120000;
const DEFAULT_RP=1000,DEFAULT_CP=50;
function assert(ok,message){if(!ok)throw new Error(message)}
function int(v,min,max){return Number.isInteger(v)&&v>=min&&v<=max}
function id(v){return typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)}
function cleanName(v){assert(typeof v==='string'&&v.trim().length>0&&v.length<=40&&!/[\x00-\x1f\x7f]/.test(v),'名前が不正です');return v.trim()}
function validateCondition(c){assert(c&&Object.hasOwn(courses,c.venue)&&Object.hasOwn(courses[c.venue],c.surface)&&courses[c.venue][c.surface].includes(c.dist)&&GONG.includes(c.going),'レース条件が不正です');return {venue:c.venue,surface:c.surface,dist:c.dist,going:c.going}}
function validateHorse(h,uid){
  assert(h&&h.ownerUid===uid&&h.provenance==='server-v1'&&h.retired===true&&h.eligible===true,'サーバー認証済み引退馬のみ出走できます');
  assert(CLASSES.includes(h.class)&&int(h.cp,0,100)&&int(h.rp,0,1000000)&&int(h.revision,0,Number.MAX_SAFE_INTEGER),'競走馬データが不正です');
  const p=h.snapshot;
  assert(p&&Array.isArray(p.stats)&&p.stats.length===6&&p.stats.every(v=>int(v,1,150)),'能力データが不正です');
  assert(int(p.dist,800,4000)&&['芝','ダート','万能'].includes(p.surface)&&styles.includes(p.style)&&int(p.surfaceAdapt45,0,4)&&int(p.adapt,0,10)&&int(p.mastery,0,100),'適性データが不正です');
  assert(Array.isArray(p.skills)&&p.skills.length<=64&&new Set(p.skills).size===p.skills.length&&p.skills.every(k=>allowedSkills.includes(k)),'特殊能力が不正です');
  const combos={};for(const [k,v] of Object.entries(p.combos||{})){assert(/^\d+$/.test(k)&&int(+k,0,jockeyNames.length-1)&&int(v,0,100),'騎手データが不正です');combos[k]=v}
  return {name:cleanName(p.name),stats:p.stats.slice(),dist:p.dist,surface:p.surface,style:p.style,surfaceAdapt45:p.surfaceAdapt45,adapt:p.adapt,mastery:p.mastery,skills:p.skills.slice(),combos};
}
function createEntry(uid,horseId,h,choice,now){
  assert(id(uid)&&id(horseId),'IDが不正です');
  assert(choice&&styles.includes(choice.style)&&int(choice.jockey,0,jockeyNames.length-1),'作戦・騎手が不正です');
  return {uid,horseId,snapshot:validateHorse(h,uid),class:h.class,cp:h.cp,rp:h.rp,revision:h.revision,style:choice.style,jockey:choice.jockey,registeredAt:now};
}
function bracket(n){assert(int(n,0,18),'頭数が不正です');return n<7?0:n<=8?8:n<=12?12:18}
function symmetricRound(v){return Math.sign(v)*Math.round(Math.abs(v))}
function interpolated(values,n,place){assert(int(place,1,n)&&n>=7,'着順が不正です');const x=(place-1)*(values.length-1)/(n-1),i=Math.floor(x),j=Math.min(values.length-1,i+1);return values[i]+(values[j]-values[i])*(x-i)}
function expected(rp,others){return others.reduce((s,v)=>s+1/(1+10**((v-rp)/400)),0)/others.length}
function pointChange(entry,all,place,special=false){
  const n=all.length,b=bracket(n);assert(b,'開催中止のためポイントなし');
  const v=BASE[b],k=CLASSES.indexOf(entry.class);
  assert(k>=0&&all.every(e=>e.class===entry.class),'クラス不一致');
  const cp=symmetricRound(interpolated(v.cp,n,place));
  const e=expected(entry.rp,all.filter(x=>x.uid!==entry.uid).map(x=>x.rp));
  const rp=symmetricRound((interpolated(v.rp,n,place)+v.rp[0]*(.5-e))*(special?1.2:1));
  const tp=Math.round((v.tp[place-1]||0)*TP_MULT[k]*(special?1.5:1));
  let nextClass=k,nextCp=entry.cp+cp;
  if((special&&place===1)||nextCp>=100){if(k<CLASSES.length-1){nextClass++;nextCp=DEFAULT_CP}else nextCp=100}
  else if(nextCp<=0){if(k>0){nextClass--;nextCp=DEFAULT_CP}else nextCp=0}
  const nextRp=Math.max(0,Math.min(1000000,entry.rp+rp));
  return {cpDelta:cp,rpDelta:nextRp-entry.rp,tpDelta:tp,beforeClass:entry.class,afterClass:CLASSES[nextClass],beforeCp:entry.cp,afterCp:nextCp,beforeRp:entry.rp,afterRp:nextRp,instantPromotion:special&&place===1&&nextClass>k};
}
function specialSelection(entries){return [...entries].sort((a,b)=>b.rp-a.rp||(a.uid>b.uid?-1:a.uid<b.uid?1:0)).slice(0,18)}
function slot(now){return Math.floor(now/ROUND_MS)}
// Preliminary course schedule. No grade labels or invented classes.
function conditionsFor(className,window){const i=CLASSES.indexOf(className);assert(i>=0&&int(window,0,Number.MAX_SAFE_INTEGER),'開催枠が不正です');const c=Object.entries(courses).flatMap(([venue,ss])=>Object.entries(ss).flatMap(([surface,ds])=>ds.map(dist=>({venue,surface,dist}))));const index=(window*17+i*31)%c.length;return {...c[index],going:GONG[(window+i)%GONG.length]}}
function results(entries,order,special){
  assert(bracket(entries.length)&&order.length===entries.length,'着順件数が不正です');
  const ids=new Set(entries.map(e=>e.uid)),hids=new Set(entries.map(e=>e.horseId));assert(ids.size===entries.length&&hids.size===entries.length,'同一参加者または馬の重複');
  const seen=new Set();return order.map((r,i)=>{const e=entries.find(x=>x.uid===r.uid&&x.horseId===r.horseId);assert(e&&!seen.has(r.uid)&&r.place===i+1,'着順データが不正です');seen.add(r.uid);return {...r,...pointChange(e,entries,i+1,special)}});
}
window.TSSparkRank={CLASSES,BASE,TP_MULT,ROUND_MS,DEFAULT_RP,DEFAULT_CP,assert,int,id,cleanName,bracket,validateHorse,validateCondition,createEntry,pointChange,specialSelection,slot,conditionsFor,results};

})();
