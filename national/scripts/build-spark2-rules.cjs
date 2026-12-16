'use strict';
const fs=require('node:fs'),path=require('node:path'),base=path.resolve(__dirname,'..'),P='tsRankSpark02';
const old=JSON.parse(fs.readFileSync(path.join(base,'spark-rtdb.fragment.json'),'utf8')).tsRankSpark01;
const cls=v=>'('+['C3','C2','C1','B2','B1','A2','A1'].map(c=>v+" === '"+c+"'").join(' || ')+')';
const auth='auth != null && auth.uid === $uid',root="root.child('"+P+"')",N=k=>"newData.child('"+k+"').val()",D=k=>"data.child('"+k+"').val()",req=a=>'newData.hasChildren(['+a.map(x=>"'"+x+"'").join(',')+'])',val=x=>({'.validate':x}),other={'$other':val(false)},int=(x,a,b)=>x+'.isNumber() && '+x+'.val() % 1 === 0 && '+x+'.val() >= '+a+' && '+x+'.val() <= '+b;
const room=(k,c,e)=>root+".child('rounds').child("+k+").child("+c+").child("+e+" + '')";
const lockRoom=room(D('kind'),D('class'),D('end')),ownRoom=root+".child('rounds').child($kind).child($class).child($end)",lock=root+".child('active').child($uid)",cut=(k,e,r)=>"("+k+" === 'special' ? "+e+" : ("+r+".child('close').exists() ? "+r+".child('close').child('at').val() : "+e+" + 600000))";
const cutoff=cut(D('kind'),D('end'),lockRoom);
const active={'.read':auth,'.write':auth+" && ((!newData.exists() && data.exists() && (!"+lockRoom+".child('players').child($uid).exists() || now >= "+cutoff+" + 1800)) || (newData.exists() && (!data.exists() || "+D('releaseAt')+" <= now)))",
'.validate':req(['id','kind','class','end','releaseAt'])+' && '+cls(N('class'))+" && ("+N('kind')+" === 'ordinary' && "+root+".child('lobbies').child("+N('class')+").val() === "+N('end')+" && "+N('end')+" <= now+10000 && "+N('end')+" + 600000 > now || "+N('kind')+" === 'special' && "+N('class')+" !== 'C3' && "+N('end')+" % 300000 === 0 && "+N('end')+" > now && "+N('end')+" <= now+300000) && "+N('id')+" === ("+N('kind')+" === 'ordinary' ? 'o_' : 's_') + "+N('class')+" + '_' + "+N('end')+" && "+N('releaseAt')+" === "+N('end')+" + ("+N('kind')+" === 'ordinary' ? 720000 : 120000)",
id:old.active.$uid.id,kind:old.active.$uid.kind,class:old.active.$uid.class,end:old.active.$uid.end,releaseAt:old.active.$uid.releaseAt,...other};
const end=lock+".child('end').val()",currentCut=cut('$kind',end,ownRoom);
const slot={'.validate':req(['horseId','cp','rp','style','jockey','snapshot']),...Object.fromEntries(['horseId','cp','rp','style','jockey','snapshot'].map(k=>[k,old.rounds.$kind.$class.$end.$uid[k]])),...other};
const distinct=(a,b)=>"(!newData.child('"+b+"').exists() || newData.child('"+a+"').child('horseId').val() !== newData.child('"+b+"').child('horseId').val())";
const player={'.write':auth+" && ((!newData.exists() && data.exists() && (("+lock+".child('end').val() + '') === $end && now < "+currentCut+" || now >= data.child('joinedAt').val() + 86400000)) || (!data.exists() && newData.exists() && ("+end+" + '') === $end && "+lock+".child('class').val() === $class && "+lock+".child('kind').val() === $kind && now < "+currentCut+"))",
'.validate':req(['joinedAt','trainerName','slots']),joinedAt:old.rounds.$kind.$class.$end.$uid.joinedAt,trainerName:old.rounds.$kind.$class.$end.$uid.trainerName,
slots:{'.validate':"newData.hasChild('0') && (!newData.child('2').exists() || newData.child('1').exists()) && "+distinct('0','1')+" && "+distinct('0','2')+" && "+distinct('1','2'),'0':slot,'1':slot,'2':slot,...other},...other};
const proof={'.validate':req(['0','1','2','3','4','5']),...other};
for(let i=0;i<18;i++){
 const key=N('key'),seat=ownRoom+".child('players').child("+N('uid')+").child('slots').child("+N('slot')+")";
 proof[i]={'.validate':req(['uid','slot','key'])+' && '+seat+'.exists() && '+key+' === '+N('uid')+" + '~' + "+N('slot')+Array.from({length:i},(_,j)=>" && "+key+" !== newData.parent().child('"+j+"').child('key').val()").join(''),uid:val("newData.isString() && newData.val().length <= 128"),slot:val("newData.val() === '0' || newData.val() === '1' || newData.val() === '2'"),key:val("newData.isString()"),...other};
}
const full="newData.child('proof').hasChildren(["+Array.from({length:18},(_,i)=>"'"+i+"'").join(',')+"])";
const proofTwo=Array.from({length:5},(_,i)=>"newData.child('proof').child('0').child('uid').val() !== newData.child('proof').child('"+(i+1)+"').child('uid').val()").join(' || ');
const close={'.write':"auth != null && $kind === 'ordinary' && "+ownRoom+".child('players').child(auth.uid).exists() && newData.exists() && (!data.exists() || data.child('at').val() > now && newData.child('at').val() < data.child('at').val() && "+full+")",
'.validate':req(['at','proof'])+" && ("+proofTwo+") && "+N('at')+" >= now - 1000 && "+N('at')+" <= now+32000 && ("+N('at')+" >= now+28000 || "+full+" || "+N('at')+" === "+root+".child('lobbies').child($class).val()+600000) && "+N('at')+" <= "+root+".child('lobbies').child($class).val()+600000 && ("+root+".child('lobbies').child($class).val() + '') === $end",at:val("newData.isNumber() && newData.val()%1 === 0"),proof,...other};
const prevRoom=room("'ordinary'",'$class',"data.val()");
const lobbies={'.read':'auth != null','$class':{'.write':"auth != null && "+cls('$class')+" && newData.exists() && (!data.exists() || data.val()+600000 <= now || "+prevRoom+".child('close').exists() && "+prevRoom+".child('close').child('at').val() <= now)",'.validate':int('newData',0,9999999999999)+" && newData.val() >= now - 10000 && newData.val() <= now + 10000"}};
const rules={[P]:{lobbies,active:{$uid:active},rounds:{$kind:{$class:{$end:{'.read':"auth != null && $end.matches(/^[0-9]{13}$/) && ($kind === 'ordinary' || $kind === 'special') && "+cls('$class'),players:{$uid:player},close,...other}}}},horseRanks:old.horseRanks,trainerRanks:old.trainerRanks}};
fs.writeFileSync(path.join(base,'spark2-rtdb.fragment.json'),JSON.stringify(rules,null,2)+'\n');
const merge=fs.readFileSync(path.join(base,'scripts/build-spark-merge.cjs'),'utf8').replaceAll('spark-rtdb.fragment.json','spark2-rtdb.fragment.json').replaceAll('tsRankSpark01','tsRankSpark02').replaceAll('spark-rules.html','spark2-rules.html').replace('現在のFirebaseルール全体を貼り付け','現在のFirebaseルール全体を貼り付け（旧全国戦も維持）');
fs.writeFileSync(path.join(base,'scripts/build-spark2-merge.cjs'),merge);
