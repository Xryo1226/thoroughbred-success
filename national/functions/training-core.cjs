'use strict';
// Developer parity prototype. The original game's UI/save are not modified.
// Base v1.10.53 formulas: initial draw, training/rest, XP rates, costs, aptitude, blue/red skills.
const {assert,int,cleanName}=require('./rank-core.cjs');
const {styles}=require('./race-engine.cjs');
const BLUE=['右回り○','左回り○','小回り○','大回り○','急坂○','平坦○','洋芝○','道悪○','スタート○','二の脚○','折り合い○','末脚○','持続力○','大舞台○','勝負根性○','内枠○','外枠○','コーナー○'];
const RED=['右回り×','左回り×','小回り×','大回り×','急坂×','平坦×','洋芝×','道悪×','出遅れ癖','掛かり癖','揉まれ弱い','大舞台×','内枠×','外枠×','コーナー×'];
const CL=(x,a,b)=>Math.max(a,Math.min(b,x)), pick=(r,a)=>a[Math.floor(r()*a.length)],rnd=(r,a,b)=>a+r()*(b-a);
const TYPES=[0,1,0,1,2,2],GAINS=[[18,3,4],[3,20,4],[15,2,10],[6,15,5],[2,2,19]],COST=[23,25,20,22,12];
const MAX_SEQ=4096;
function initial(name,random){
 name=cleanName(name);assert([...name].length<=9,'馬名は9文字以内です');
 const x=random(),talent=x<.50?0:x<.75?1:x<.80?2:x<.95?3:x<.99?4:5,base=[28,13,5,45,60,75][talent]+rnd(random,-4,4);
 const stats=Array.from({length:6},()=>Math.round(CL(base+rnd(random,-7,7),1,120)));
 const sex=random()<.5?'牡':'牝',growth=pick(random,['超早熟','早熟','普通','普通','晩成','超晩成']),surface=pick(random,['芝','芝','ダート','万能']),u=random(),dist=surface==='ダート'?(u<.15?1200:u<.45?1600:u<.9?pick(random,[1800,2000]):pick(random,[2100,2400])):pick(random,[1200,1600,2000,2400,3000]);
 const skills=[];if(random()<.55)skills.push(pick(random,BLUE));if(random()<.28)skills.push(pick(random,RED.filter(k=>!skills.includes(k.replace('×','○')))));
 const h={name,sex,age:2,w:21,stats,talent,growth,surface,dist,style:pick(random,styles),surfaceAdapt45:surface==='万能'?4:0,adapt:0,mastery:0,skills,xp:[0,0,0],energy:100,health:100,mood:3,fatigue:0,ready:50,injury:0,injuryName:'',decline:rnd(random,.4,1.5),peakAge:({超早熟:3,早熟:4,普通:5,晩成:6,超晩成:7}[growth])+rnd(random,.55,1.25),retired:false,reason:null,peakStats:stats.slice()};
 return h;
}
const cost=v=>v<10?3:v<20?5:v<40?7:v<60?10:v<70?14:v<80?20:v<90?30:v<100?45:70;
const growth=h=>CL(1.55-Math.abs(h.age+(h.w-1)/48-({超早熟:2.5,早熟:3,普通:4,晩成:5,超晩成:6}[h.growth]))*.25,.25,1.55)*[1,.9,.8,1.12,1.25,1.4][h.talent]*1.65;
const mood=(h,d)=>h.mood=CL(h.mood+d,1,5);
function peak(h){if(h.stats.reduce((a,b)=>a+b,0)>h.peakStats.reduce((a,b)=>a+b,0))h.peakStats=h.stats.slice()}
function advance(h,r){h.w++;if(h.w>48){h.age++;h.w=1}if(h.age>8){h.retired=true;h.reason='年齢上限で引退';return}if(h.age+(h.w-1)/48>h.peakAge+.7&&h.w%8===0){let i=Math.floor(r()*6);h.stats[i]=Math.max(10,h.stats[i]-Math.max(1,Math.round(h.decline)))}if(h.injury>0)h.injury--}
function risk(h,i){return Math.round(CL((60-h.energy)*[.65,.8,.9,.75,.25][i]+Math.max(0,h.fatigue-20)*.25+Math.max(0,85-h.health)*.45,0,80))}
function rates(e,f){let [great,fail]=e>=80?[12,1]:e>=60?[10,3]:e>=40?[8,7]:e>=20?[5,15]:[2,30];return {great,fail:Math.min(55,fail+Math.floor(Math.max(0,f-25)/5))}}
function exact(o,keys){assert(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)),'操作データが不正です')}
function actionShape(a){
 assert(a&&typeof a.type==='string','操作データが不正です');
 switch(a.type){
 case 'train':exact(a,['type','index']);assert(int(a.index,0,4),'調教が不正です');break;
 case 'rest':case 'retire':case 'surface':exact(a,['type']);break;
 case 'upgrade':exact(a,['type','index','count']);assert(int(a.index,0,5)&&int(a.count,1,120),'強化量が不正です');break;
 case 'extra':exact(a,['type','kind']);assert(['adapt','mastery'].includes(a.kind),'適性が不正です');break;
 case 'skill':exact(a,['type','skill']);assert(typeof a.skill==='string'&&(BLUE.includes(a.skill)||RED.map(k=>'克服：'+k).includes(a.skill)),'特殊能力が不正です');break;
 default:throw Error('未対応の育成操作です');
 }
 return a;
}
function reduce(current,a,r){
 actionShape(a);assert(!current.retired,'引退済みの馬です');const h=structuredClone(current);let result='';
 const spend=(t,n)=>{assert(h.xp[t]>=n,'経験値が不足しています');h.xp[t]-=n};
 switch(a.type){
 case 'train':{
  assert(h.energy>=15&&!h.injury,'体力不足または故障中です');const i=a.index;h.ready=CL(h.ready+[14,13,19,16,10][i],0,100);h.fatigue=CL(h.fatigue+8,0,100);
  if(r()<risk(h,i)/100){const q=r(),[name,weeks]=q<.4?['軽度の脚部不安',1]:q<.7?['筋肉痛',2]:q<.88?['捻挫',5]:q<.96?['骨折',Math.round(rnd(r,16,24))]:q<.99?['屈腱炎',Math.round(rnd(r,32,48))]:['重度の故障',0];h.injuryName=name;h.health=CL(h.health-15,0,100);h.energy=CL(h.energy-10,0,100);h.injury=weeks+1;h.health=Math.min(h.health,({'軽度の脚部不安':85,'筋肉痛':75,'捻挫':60,'骨折':30,'屈腱炎':20,'重度の故障':10})[name]);h.mood=Math.min(h.mood,weeks>=16?2:weeks>=5?3:4);result='故障：'+name;if(!weeks||!h.health){h.retired=true;h.reason='故障により引退';break}}
  else{const rate=rates(h.energy,Math.max(0,h.fatigue-8)),roll=r()*100,great=roll<rate.great,failed=roll>=100-rate.fail;if(failed&&r()<.65)mood(h,-1);else if(great&&r()<.35)mood(h,1);else if(h.fatigue>=45&&r()<Math.min(.45,(h.fatigue-35)/120))mood(h,-1);GAINS[i].forEach((v,j)=>h.xp[j]+=Math.round(v*(h.energy<35?.65:1)*(.8+h.mood*.1)*growth(h)*(failed?.2:great?1.25:1)));h.energy=CL(h.energy-COST[i],0,100);result=failed?'調教失敗':great?'調教大成功':'調教成功'}
  peak(h);advance(h,r);break;
 }
 case 'rest':h.ready=CL(h.ready-5,0,100);h.fatigue=CL(h.fatigue-15,0,100);h.energy=CL(h.energy+40,0,100);h.health=CL(h.health+9,0,100);if(!h.injury&&r()<.55)mood(h,1);advance(h,r);result='休養';break;
 case 'upgrade':for(let n=0;n<a.count;n++){assert(h.stats[a.index]<120,'能力上限です');spend(TYPES[a.index],cost(h.stats[a.index]));h.stats[a.index]++}peak(h);result='能力強化';break;
 case 'extra':assert(h[a.kind]<10,'適性強化上限です');spend(a.kind==='adapt'?1:2,60);h[a.kind]++;result='適性強化';break;
 case 'surface':assert(h.surfaceAdapt45<4,'馬場適性上限です');for(let i=0;i<3;i++)spend(i,(h.surfaceAdapt45+1)*50);h.surfaceAdapt45++;if(h.surfaceAdapt45===4)h.surface='万能';result='馬場適応強化';break;
 case 'skill':if(a.skill.startsWith('克服：')){const k=a.skill.slice(3);assert(h.skills.includes(k),'未所持の赤特です');for(let i=0;i<3;i++)spend(i,90);h.skills=h.skills.filter(v=>v!==k)}
 else{assert(!h.skills.includes(a.skill)&&!h.skills.includes(a.skill.replace('○','×')),'習得できない特殊能力です');for(let i=0;i<3;i++)spend(i,60);h.skills.push(a.skill)}result='特殊能力';break;
 case 'retire':h.retired=true;h.reason='任意引退';result='引退';break;
 }
 if(h.retired)result=h.reason;
 assert(h.stats.every(v=>int(v,1,120))&&h.xp.every(v=>int(v,0,1000000))&&int(h.surfaceAdapt45,0,4)&&int(h.adapt,0,10)&&int(h.mastery,0,10),'育成データが不正です');
 return {horse:h,result};
}
function snapshot(h){assert(h.retired,'未引退の馬です');return {name:h.name,stats:h.peakStats.slice(),dist:h.dist,surface:h.surface,surfaceAdapt45:h.surfaceAdapt45,style:h.style,adapt:h.adapt,mastery:h.mastery,skills:h.skills.slice(),combos:{}}}
module.exports={initial,reduce,snapshot,actionShape,exact,BLUE,RED,MAX_SEQ};
