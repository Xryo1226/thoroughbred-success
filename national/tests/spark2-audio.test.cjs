'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{createHost}=require('../spark2-host.js');
test('national overlay uses the SAME game document and switches the existing audio on return',()=>{
 const calls=[],events={},child={},menu={inert:false},button={isConnected:true,focus(){calls.push('focus')}};
 const f={contentWindow:child,style:{},setAttribute(){},remove(){calls.push('remove')}};
 const win={location:{href:'index.html'},history:{state:null,pushState(s){this.state=s;calls.push('push')},back(){this.state=null;calls.push('back');events.popstate()}},addEventListener(k,fn){events[k]=fn}};
 const doc={activeElement:button,getElementById:()=>menu,createElement:t=>(a.equal(t,'iframe'),f),body:{append(x){a.equal(x,f);calls.push('append')}}};
 const host=createHost({win,doc,music:k=>calls.push('music:'+k),recover:()=>calls.push('recover'),sound:k=>calls.push('sound:'+k)});
 host.open();a.equal(menu.inert,true);a.ok(!calls.includes('remove'));a.equal(host.api.owns(child),true);
 host.api.scene({},'race');a.ok(!calls.includes('music:race'));
 host.api.scene(child,'race');host.api.effect(child,'win');a.ok(calls.includes('music:race'));a.ok(calls.includes('sound:win'));
 host.api.close(child);a.equal(menu.inert,false);a.equal(host.api.owns(child),false);a.equal(calls.filter(x=>x==='append').length,1);a.ok(calls.includes('back'));a.equal(calls.at(-3),'music:title');
});
test('embedded name page starts host BGM without a child gesture; returns through host, no second AudioContext',()=>{
 const calls=[],handlers={},win={};win.parent={tsNationalHost57:{owns:w=>w===win,scene:(w,k)=>calls.push('scene:'+k),effect:(w,k)=>calls.push('effect:'+k),recover:()=>calls.push('recover'),close:()=>calls.push('close')}};
 const doc={addEventListener(k,fn){handlers[k]=fn}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../spark2-audio.js'),'utf8'),{window:win,document:doc});
 a.deepEqual(calls,['scene:menu']);win.tsNationalAudio.scene('race');win.tsNationalAudio.once('test-win');win.tsNationalAudio.once('test-win');
 handlers.click({target:{closest:s=>s==='[data-vs-return]'?{}:null},preventDefault:()=>calls.push('prevent')});
 a.deepEqual(calls,['scene:menu','scene:race','effect:win','prevent','close']);
});
