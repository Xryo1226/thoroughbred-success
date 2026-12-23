'use strict';
const test=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),E=require('../functions/race-engine.cjs'),V=require('../spark2-race-view.js'),{createView}=require('../spark2-presentation.js'),{createHost}=require('../spark2-host.js');
const race={id:'test',kind:'ordinary',class:'C3',condition:{venue:'東京',surface:'芝',dist:1600,going:'良'}};
function entries(n,combo=0){return Array.from({length:n},(_,i)=>({uid:'owner'+Math.floor(i/3),horseId:'horse'+i,jockey:0,style:'先行',snapshot:{name:'馬'+i,stats:[78,78,78,78,78,78],dist:1600,surface:'芝',surfaceAdapt45:0,style:'先行',adapt:0,mastery:0,skills:['末脚○'],combos:i===0?{'0':combo}:{}}}))}
test('canonical simulation is reproducible, all field sizes; combo rating changes race performance',()=>{
 for(const n of [6,8,10,12,15,18]){
  const es=entries(n),game=E.simulate(es,race.condition,12345,false),again=E.simulate(es,race.condition,12345,false);
  a.deepEqual(game,again);a.equal(game.order.length,n);a.equal(new Set(game.order.map(x=>x.num)).size,n);
  const replay={...game,photo:V.photo(game.order,game.durationMs)};
  a.equal(V.sample(replay,-2000).phase,'pre');a.equal(V.sample(replay,V.presentationDuration(replay)).phase,'goal');
  a.deepEqual(V.sample(replay,2000),V.sample(replay,2000));
 }
 let untrained=E.simulate(entries(6),race.condition,444,false),trained=E.simulate(entries(6,100),race.condition,444,false);
 a.notDeepEqual(trained.frames,untrained.frames);a.ok(trained.order.find(x=>x.horseId==='horse0').time<=untrained.order.find(x=>x.horseId==='horse0').time)
});
test('photo finish uses a shared replay clock, never recalculates results',()=>{
 const p={durationMs:1000,intervalMs:500,frames:[[[0,1]],[[50,1]],[[103,1]]],photo:{start:500,stop:725}};
 a.equal(V.sample(p,1001).mode,'slow');a.equal(V.sample(p,4400).mode,'freeze');a.equal(V.sample(p,6000).mode,'runout');a.equal(V.sample(p,V.presentationDuration(p)).phase,'goal');
 a.equal(V.photo([{time:10},{time:11}],2000),null);
});
test('archive combos are persisted and bounded rather than discarded',()=>{
 const s=fs.readFileSync(require.resolve('../spark2-client.js'),'utf8'),C=require('../../cloud-save/core.js'),{storage}=require('../../cloud-save/tests/fixtures.cjs'),id='1-00000000-0000-0000-0000-000000000000',raw=storage({[C.ACTIVE]:id,[C.ROOT]:'{"archive":[]}'}),protectedStorage=C.namespace(raw);
 protectedStorage.setItem(C.ROOT,JSON.stringify({archive:[{name:'愛馬',stats:Array(6).fill(90),surface:'芝',dist:1600,style:'先行',combos:{'0':12,'3':105,'42':99,'bad':4}}]}));
 const stub={window:{TSSparkCore:{hash32:()=>1},TSSparkEngine:E},document:{getElementById:()=>({})},protectedStorage};
 vm.runInNewContext(s.replace("$('retry').onclick=start;start();","$('retry').onclick=start;tsRankStorage=protectedStorage;window.testSource=source;"),stub);
 const h=stub.window.testSource()[0];a.deepEqual(JSON.parse(JSON.stringify(h.snapshot.combos)),{'0':12,'3':100});
});
test('presentation adapter uses actual renderer interface, shows all owned horses and restores game DOM',()=>{
 const all=[],doc={createElement(tag){const e={tag,style:{},dataset:{},children:[],setAttribute(){},append(...xs){this.children.push(...xs);xs.forEach(x=>x.parent=this)},remove(){this.removed=true;this.parent?.children.splice(this.parent.children.indexOf(this),1)}};all.push(e);return e},getElementById(id){return all.find(x=>x.id===id&&!x.removed)}};
 doc.body=doc.createElement('body');const old=doc.createElement('div');old.id='racebox';doc.body.append(old);
 const game=E.simulate(entries(6),race.condition,444,false),calls=[],replay={...game,photo:null};
 const v=createView({doc,paint:(xs,r,lead,pace)=>calls.push({xs,r,lead,pace}),phaseText:()=>{},cinemaLabel:()=>{},cinemaAudio:()=>{},sound:()=>{},music:()=>{},recover:()=>{}},{race,replay,uid:'owner0'});
 a.equal(old.id,'tsNationalPark58_racebox');
 v.update(V.sample(replay,-9000));v.update(V.sample(replay,-1000));v.update(V.sample(replay,1000));a.equal(calls.length,1);a.equal(calls[0].xs.filter(x=>x.nationalOwn).length,3);a.equal(calls[0].r[9],'東京');
 v.close();a.equal(old.id,'racebox');a.equal(doc.getElementById('raceLayer106'),undefined);
});
test('only owning frame mounts a race view, unmount on browser back',()=>{
 const child={},events={},frame={contentWindow:child,style:{},setAttribute(){},remove(){}},calls=[];
 const win={location:{href:'index.html'},history:{state:null,pushState(s){this.state=s},back(){this.state=null;events.popstate()}},addEventListener(k,f){events[k]=f}};
 const doc={getElementById:()=>null,createElement:()=>frame,body:{append(){}}};
 const host=createHost({win,doc,music(){},recover(){},sound(){},createRaceView(){calls.push('mount');return{update(){calls.push('frame')},close(){calls.push('close')}}}});
 host.open();a.equal(host.api.mount({}, {race}),false);a.equal(host.api.mount(child,{race}),true);host.api.mount(child,{race});a.equal(frame.style.visibility,'hidden');host.api.frame(child,{});host.api.close(child);a.equal(frame.style.visibility,'');a.deepEqual(calls,['mount','frame','close']);
});
test('45ms full-resolution replay preserves 135ms race settlement and all official results',()=>{
 const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../spark-engine.js'),'utf8'),{window});
 for(const n of [6,8,10,12,15,18]){
  for(const [condition,special] of [[race.condition,false],[{venue:'園田',surface:'ダート',dist:1870,going:'重'},true]]){
   const es=entries(n,15),seed=1000+n;
   const old=E.simulate(es,condition,seed,special),full=E.simulate(es,condition,seed,special,1);
   a.equal(old.intervalMs,135);a.equal(full.intervalMs,45);a.equal(full.durationMs,old.durationMs);a.equal(full.frames.length,1+full.durationMs/45);
   a.equal(full.frames.length,3*(old.frames.length-1)+1);
   a.deepEqual(full.order,old.order);a.deepEqual(full.roster,old.roster);a.equal(full.pace,old.pace);
   // Every formerly sampled point is still on the exact same trajectory.
   old.frames.forEach((points,i)=>points.forEach(([pos,lane],j)=>{
     const [p,l]=full.frames[i*3][j];a.equal(Math.round(Math.min(104,p)*100)/100,pos);a.equal(l,lane)
   }));
   a.equal(JSON.stringify(window.TSSparkEngine.simulate(es,condition,seed,special,1)),JSON.stringify(full));
  }
 }
});
test('position interpolation uses the same discrete lane as the main game',()=>{
 const replay={durationMs:90,intervalMs:45,frames:[[[0,1]],[[10,3]],[[20,4]]],photo:null};
 a.deepEqual(V.sample(replay,22.5).points,[[5,1]]);
 a.deepEqual(V.sample(replay,45).points,[[10,3]]);
 a.deepEqual(V.sample(replay,90).points,[[20,4]]);
});
test('national screen uses the exact 45ms friend-race timer and no dedicated renderer',()=>{
 const all=[],doc={createElement(tag){const e={tag,style:{},dataset:{},children:[],setAttribute(){},append(...xs){this.children.push(...xs);xs.forEach(x=>x.parent=this)},remove(){this.removed=true;this.parent?.children.splice(this.parent.children.indexOf(this),1)}};all.push(e);return e},getElementById(id){return all.find(x=>x.id===id&&!x.removed)}};
 doc.body=doc.createElement('body');
 const game=E.simulate(entries(6),race.condition,444,false,1),replay={...game,photo:null};
 let clock=0,callback=null,cleared=0,paints=0,goals=0;
 const options={doc,paint(){paints++;a.equal(doc.getElementById('track').dataset.nationalSmooth,undefined)},phaseText(){},cinemaLabel(){},cinemaAudio(){},sound(){},music(){},recover(){},sample:V.sample,now:()=>clock,monotonic:()=>clock,setTimer(fn,ms){a.equal(ms,45);callback=fn;return 17},clearTimer(id){a.equal(id,17);cleared++}};
 const view=createView(options,{race:{...race,startAt:0},replay,uid:'owner0',onGoal:()=>goals++});
 a.equal(paints,1);clock=45;callback();a.equal(paints,2);clock=90;callback();a.equal(paints,3);
 clock=replay.durationMs;callback();a.equal(goals,1);a.equal(cleared,1);view.close();a.equal(cleared,1);
 const other=createView(options,{race:{...race,startAt:clock},replay,uid:'owner0'});other.close();a.equal(cleared,2);
});
test('SVG background reuses four paths, ignores camera zoom jumps, and only moves for actual travel',()=>{
 const {ground,infoDue}=require('../spark2-smooth.js');let created=0;const doc={createElementNS(){created++;return {attrs:{},getAttribute(k){return this.attrs[k]},setAttribute(k,v){this.attrs[k]=v}}}};
 const node={ownerDocument:doc,children:[],replaceChildren(){this.children=[]},append(x){this.children.push(x)}};
 const frame={bend:()=>0,leadX:310,leadM:900,scale:4,goalX:400,surface:'芝',replaying:false,railTravel:3600};
 ground(node,frame);a.equal(created,4);const marks=node.children[2].attrs.d;
 ground(node,{...frame,scale:2});a.equal(created,4);a.equal(node.children[2].attrs.d,marks);
 ground(node,{...frame,leadM:904,scale:2,railTravel:3608});a.equal(created,4);a.notEqual(node.children[2].attrs.d,marks);
 ground(node,{...frame,leadM:906,scale:2,goalX:300});a.equal(node.children[3].attrs.d,'M300 30v138');
 a.equal(infoDue(node,0,''),true);a.equal(infoDue(node,16,''),false);a.equal(infoDue(node,45,''),true);a.equal(infoDue(node,46,'slow'),true);
});
test('existing main trainer name is preferred, legacy nickname remains a fallback, and only first entry needs input',async()=>{
 const s=fs.readFileSync(require.resolve('../spark2-client.js'),'utf8'),C=require('../../cloud-save/core.js'),{storage}=require('../../cloud-save/tests/fixtures.cjs'),id='1-00000000-0000-0000-0000-000000000000',raw=storage({[C.ACTIVE]:id,'ts-trainer-name26':'旧版名'}),store=C.namespace(raw),elements=new Map();
 store.setItem('ts-trainer-name26','本編名');store.setItem('ts-rank-spark-name','旧全国名');
 const values=new Proxy({},{get:(_o,k)=>store.getItem(k),deleteProperty:(_o,k)=>{store.removeItem(k);return true}});let opens=0,reads=0;
 const stub={window:{TSSparkCore:{},TSSparkEngine:E,tsRankOpen(){opens++}},document:{getElementById(id){if(!elements.has(id))elements.set(id,{});return elements.get(id)}},protectedStorage:store};
 vm.runInNewContext(s.replace("$('retry').onclick=start;start();","$('retry').onclick=start;tsRankStorage=protectedStorage;Object.assign(window,{resolveName,openWithName,validName});"),stub);
 const get=async()=>{reads++;return '登録プロフィール'};
 a.equal(await stub.window.resolveName(store,get),'本編名');a.equal(reads,0);
 delete values['ts-trainer-name26'];a.equal(await stub.window.resolveName(store,get),'登録プロフィール');a.equal(reads,1);
 a.equal(await stub.window.resolveName(store,async()=>{throw Error('connection')}),'旧全国名');
 delete values['ts-rank-spark-name'];a.equal(await stub.window.resolveName(store,async()=>null),'');
 a.equal(stub.window.validName('a'),'');stub.window.openWithName('初回名',true);stub.window.openWithName('初回名',true);a.equal(opens,1);a.equal(values['ts-trainer-name26'],'初回名');a.equal(values['ts-rank-spark-name'],'初回名');a.equal(raw.getItem('ts-trainer-name26'),'旧版名');
});
test('national canvas keeps the exact main geometry and caches numbered horse sprites across frames',()=>{
 const renderer=require('../spark2-canvas.js');let canvases=0,draws=[],main,created=0;
 function makeContext(){const c={setTransform(){},translate(){},fillRect(){},beginPath(){},moveTo(){},quadraticCurveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},ellipse(){},fillText(){},drawImage(sprite,x,y,w,h){draws.push({sprite,x,y,w,h})}};return c}
 const doc={defaultView:{devicePixelRatio:3},createElement(tag){a.equal(tag,'canvas');canvases++;const ctx=makeContext(),canvas={setAttribute(){},getContext:()=>ctx};if(!main)main=canvas;return canvas}};
 const track={ownerDocument:doc,dataset:{},replaceChildren(...children){created++;this.children=children}};
 const xs=Array.from({length:18},(_,i)=>({num:i+1,frame:i%8+1,pos:70-i*.2,lane:i%5,h:{},nationalOwn:i<3}));
 const p={xs,leadM:1120,leadX:310,scale:4,goalX:400,bend:x=>0,surface:'芝',replaying:false,dist:1600,colors:['#fff','#222','#c43d3d','#3169bc','#e2c539','#388b50','#e58a32','#df92b0'],spread:54.4,hasOwn:true,label:'C3'};
 a.equal(renderer.paint(track,p),true);a.equal(track.dataset.nationalRenderer,'canvas');a.equal(canvases,19);a.equal(created,1);a.equal(draws.length,18);a.equal(draws[0].x,298);a.equal(draws[0].y,140+require('../spark2-smooth.js').strideOffset(xs[0],1600));
 const sprites=draws.map(x=>x.sprite);draws=[];
 a.equal(renderer.paint(track,{...p,leadM:1122,leadX:310}),true);a.equal(canvases,19);a.equal(created,1);a.deepEqual(draws.map(x=>x.sprite),sprites);a.equal(draws[0].x,290);a.equal(track.children[0],main);
 renderer.release(track);a.equal(track.children.length,0);a.equal(track.dataset.nationalRenderer,undefined);
});
test('local diagnostics record actual update intervals and separate CPU draw cost',()=>{
 const {metrics}=require('../spark2-canvas.js'),m=metrics();m.record(0,3);m.record(16,4);m.record(32,5);m.record(92,7);m.pause();
 const p=m.snapshot('canvas');a.equal(p.frames,4);a.equal(p.fps,33);a.equal(p.slowFrames,1);a.equal(p.maxGapMs,60);a.equal(p.avgPaintMs,4.8);a.equal(p.maxPaintMs,7);a.equal(p.renderer,'canvas');
});

test('rail motion stays visible even in a wide, steady pack and avoids identical repeating frames',()=>{
 const {railMarks,strideOffset,cameraScale}=require('../spark2-smooth.js');
 let base={leadM:1000,leadX:310,replaying:false,scale:1,railTravel:3000};
 a.deepEqual(railMarks(base),railMarks({...base,scale:8}));
 // One ordinary post interval: length pattern still changes (no exact visual strobe).
 const shifted=railMarks({...base,leadM:1016,railTravel:3048});
 a.deepEqual(shifted.map(x=>x.x),railMarks(base).map(x=>x.x));a.notDeepEqual(shifted,railMarks(base));
 const wrapBefore=railMarks({...base,leadM:1007.999,railTravel:3023.997}),wrapAfter=railMarks({...base,leadM:1008.001,railTravel:3024.003});
 a.equal(wrapBefore[0].major,wrapAfter[1].major);a.ok(Math.abs(wrapBefore[0].x-wrapAfter[1].x)<.01);
 const moved=railMarks({...base,leadM:1001.5,railTravel:3004.5});a.notEqual(moved[0].x,railMarks(base)[0].x);
 const z={};const before=cameraScale(z,120,0),after=cameraScale(z,125,16);a.equal(after,before);a.ok(125*after<=260);
 const wide=cameraScale(z,300,32);a.ok(300*wide<=260);
 const h={num:1,pos:50};a.notEqual(strideOffset(h,1600),strideOffset({...h,pos:50.1},1600));a.ok(Math.abs(strideOffset(h,1600))<=1.15);
 // Photo replay's camera tracks a fixed goal line: background remains anchored.
 const photo={leadM:1600,leadX:196,replaying:true,scale:5};
 a.deepEqual(railMarks(photo),railMarks({...photo,leadM:1602,leadX:206}));
});

test('local diagnostics distinguish actual replay stoppage from steady pack formation',()=>{
 const m=require('../spark2-canvas.js').metrics();
 m.record(0,2,29);m.record(16,2,29.1);m.record(32,2,29.1);m.record(48,2,29.1);m.record(64,2,29.2);
 a.equal(m.snapshot('canvas').maxReplayStallMs,32);
 m.pause();m.record(1000,2,29.2);m.record(1016,2,29.3);
 a.equal(m.snapshot('canvas').maxReplayStallMs,32);
});

test('national rail timeline matches Dream race projected forward travel at all field sizes',()=>{
 for(const n of [6,8,12,18]){
  const game=E.simulate(entries(n),race.condition,444,false,1),rail=V.railTimeline(game,1600);
  let previous=null,reference=0,midDistance=0,midTime=0,midRail=0;
  for(let i=0;i<game.frames.length;i++){
   const points=game.frames[i],lead=Math.max(...points.map(p=>p[0]))*16,tail=Math.min(...points.map(p=>p[0]))*16;
   const blend=Math.max(0,Math.min(1,(65-(1600-lead))/40)),scale=Math.min(8,260/Math.max(32,lead-tail))*(1-blend)+5*blend;
   if(previous){reference+=Math.max(0,lead-previous.lead)*(scale+previous.scale)/2;
    if(lead>=320&&lead<=1200){midDistance+=lead-previous.lead;midTime+=.045;midRail+=rail.at(i*45)-rail.at((i-1)*45)}
   }
   a.ok(Math.abs(rail.at(i*45)-reference)<1e-7);
   if(i>0)a.ok(rail.at((i-.5)*45)>=rail.at((i-1)*45));
   previous={lead,scale};
  }
  a.ok(midRail/midTime>midDistance/midTime*3);
  a.equal(V.sample(game,game.durationMs).phase,'goal');
 }
});

test('the real main-game painter generates exactly the same rail and horse coordinates for the national replay',()=>{
 const source=fs.readFileSync(require.resolve('../../index.html'),'utf8'),start=source.indexOf('function railTravel195('),end=source.indexOf('const coats196=',start),body=source.slice(start,end);
 a.ok(!/nationalSmooth|strideOffset|TSNationCanvas|cameraScale/.test(body));
 a.ok(source.includes('createView({doc:document,paint:paint195,'));
 a.ok(!source.includes('src="national/spark2-canvas.js'));a.ok(!source.includes('src="national/spark2-smooth.js'));
 function render(xs,r,pace,replayMode=''){
  const nodes={},track={dataset:replayMode?{photoReplay:replayMode}:{},querySelector(){return {} }};
  nodes.track=track;nodes.raceGround103={};nodes.raceGap103={};nodes.raceDots103={append(g){nodes[g.id]=g}};
  const phase=[];
  const ctx={ $:id=>nodes[id],course195:()=>({straight:false}),cl:(v,a,b)=>Math.max(a,Math.min(b,v)),colors:Array(8).fill('#fff'),phaseText140:(...args)=>phase.push(args),document:{createElementNS(){return {style:{removeProperty(){}},setAttribute(k,v){this[k]=v}}}} };
  vm.runInNewContext(body+';this.paint=paint195',ctx);
  const lead=xs.reduce((a,b)=>b.pos>a.pos?b:a);
  ctx.paint(xs,r,lead,pace);
  return {rail:nodes.raceGround103.innerHTML,horses:xs.map(x=>nodes['raceHorse103_'+x.num].transform),gap:nodes.raceGap103.textContent};
 }
 for(const [n,dist] of [[6,1600],[18,2200]]){
  const r=['同一条件',0,'条件','芝',dist,n,0,0,0,'東京'],es=entries(n).map((e,i)=>({...e,snapshot:{...e.snapshot,dist,stats:Array(6).fill(n===6?78:35+i/(n-1)*80)}}));
  const g=E.simulate(es,{...race.condition,dist},444,false,1);
  for(const ratio of [.025,.18,.34,.5,.68,.84,.98]){
   const f=V.sample(g,g.durationMs*ratio),nation=g.roster.map((h,i)=>({n:h.name,num:h.num,frame:h.frame,h:{},nationalOwn:i<3,pos:f.points[i][0],lane:f.points[i][1]})),dream=nation.map(({nationalOwn,...x})=>({...x,h:{}}));
   a.deepEqual(render(nation,r,g.pace),render(dream,r,g.pace));
   a.deepEqual(render(nation,r,g.pace,'slow'),render(dream,r,g.pace,'slow'));
  }
 }

});

test('wide field no longer freezes or reverses the shared fence scroll while leader advances',()=>{
 const source=fs.readFileSync(require.resolve('../../index.html'),'utf8'),start=source.indexOf('function railTravel195('),end=source.indexOf('function paint195(',start),ctx={};
 vm.runInNewContext(source.slice(start,end)+';this.travel=railTravel195',ctx);
 const d=2200,es=entries(6).map((e,i)=>({...e,jockey:i%10,style:['逃げ','先行','差し','追込'][i%4],snapshot:{...e.snapshot,dist:d,stats:Array(6).fill(i===0?25:100),skills:[]}}));
 const game=E.simulate(es,{venue:'新潟',surface:'芝',dist:d,going:'不良'},444,false,1);
 const positions=t=>V.sample(game,t).points.map(x=>x[0]*d/100);
 const oldTravel=ps=>Math.max(...ps)*Math.min(8,260/Math.max(32,Math.max(...ps)-Math.min(...ps)));
 const p1=positions(13000),p2=positions(14000),lead1=Math.max(...p1),lead2=Math.max(...p2);
 a.ok(lead2-lead1>80);
 a.ok(Math.abs(oldTravel(p2)-oldTravel(p1))<15,'reproduces almost stationary old fence');
 a.ok(ctx.travel(lead2,d,false)-ctx.travel(lead1,d,false)>640);
 // When the ordinary camera is at 8px/m, the existing Dream motion is exact.
 for(const metres of [0,150,600,1200,2000])a.equal(ctx.travel(metres,d,false),metres*8);
 // Continuous forward motion through the goal blend, no phase reset.
 for(let m=0;m<d+100;m+=.5){const delta=ctx.travel(m+.5,d,false)-ctx.travel(m,d,false);a.ok(delta>=2.5-1e-8&&delta<=4+1e-8)}
 // In slow-motion photo replay the original fixed camera has fixed scenery.
 a.equal(ctx.travel(d-5,d,true)-(196-5*5),ctx.travel(d+5,d,true)-(196+5*5));
});
