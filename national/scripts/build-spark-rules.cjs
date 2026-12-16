'use strict';
const fs=require('node:fs'),path=require('node:path');
const P='tsRankSpark01',auth='auth != null && auth.uid === $uid',
 cls=v=>`(${v} === 'C3' || ${v} === 'C2' || ${v} === 'C1' || ${v} === 'B2' || ${v} === 'B1' || ${v} === 'A2' || ${v} === 'A1')`,
 integer=(v,min,max)=>`${v}.isNumber() && ${v}.val() % 1 === 0 && ${v}.val() >= ${min} && ${v}.val() <= ${max}`,
 str=(v,min,max)=>`${v}.isString() && ${v}.val().length >= ${min} && ${v}.val().length <= ${max}`,
 prop=(key)=>"newData.child('"+key+"')",
 required=keys=>`newData.hasChildren([${keys.map(x=>"'"+x+"'").join(',')}])`,
 field=expr=>({'.validate':expr}),other={'$other':field(false)};
const kind=prop('kind')+'.val()',classVal=prop('class')+'.val()',end=prop('end')+'.val()',id=prop('id')+'.val()';
const windowOk=(kind,end)=>`((${kind} === 'ordinary' && ${end} % 120000 === 0 && ${end} <= now + 120000) || (${kind} === 'special' && ${end} % 300000 === 0 && ${end} <= now + 300000)) && ${end} > now`;
const lock= "root.child('"+P+"').child('active').child($uid)";
const oldEntry="root.child('"+P+"').child('rounds').child(data.child('kind').val()).child(data.child('class').val()).child(data.child('end').val() + '').child($uid)";
const active={
 '.read':auth,
 '.write':auth+` && ((!newData.exists() && data.exists() && (!${oldEntry}.exists() || now >= data.child('end').val() + 1800)) || (newData.exists() && (!data.exists() || data.child('releaseAt').val() <= now)))`,
 '.validate':required(['id','kind','class','end','releaseAt','horseId'])+' && '+cls(classVal)+' && '+windowOk(kind,end)+` && (${kind} !== 'special' || ${classVal} !== 'C3') && ((${kind} === 'ordinary' && ${id} === 'o_' + ${classVal} + '_' + ${end}) || (${kind} === 'special' && ${id} === 's_' + ${classVal} + '_' + ${end})) && ${prop('releaseAt')}.val() === ${end} + 120000`,
 id:field(str('newData',1,40)),kind:field("newData.val() === 'ordinary' || newData.val() === 'special'"),class:field(cls('newData.val()')),end:field("newData.isNumber() && newData.val() % 1 === 0"),releaseAt:field("newData.isNumber()"),horseId:field("newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{1,80}$/)"),...other
};
const entry={
 '.write':auth+` && ((!newData.exists() && data.exists() && (now < data.child('end').val() || now >= data.child('end').val() + 86400000)) || (!data.exists() && newData.exists() && ${lock}.child('end').val() === ${end} && ${lock}.child('kind').val() === $kind && ${lock}.child('class').val() === $class && ${lock}.child('horseId').val() === ${prop('horseId')}.val()))`,
 '.validate':required(['horseId','class','end','cp','rp','style','jockey','trainerName','snapshot','joinedAt'])+` && $end === (${end} + '') && $class === ${classVal} && ${cls(classVal)} && ${windowOk('$kind',end)} && ($kind !== 'special' || $class !== 'C3')`,
 horseId:field("newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{1,80}$/)"),class:field(cls('newData.val()')),end:field("newData.isNumber() && newData.val() % 1 === 0"),
 cp:field(integer('newData',0,100)),rp:field(integer('newData',0,1000000)),style:field("newData.val() === '逃げ' || newData.val() === '先行' || newData.val() === '差し' || newData.val() === '追込'"),jockey:field(integer('newData',0,39)),trainerName:field(str('newData',1,40)),snapshot:field(str('newData',2,4500)),joinedAt:field("newData.isNumber() && newData.val() <= now && newData.val() >= now - 10000"),...other
};
const commonRank={name:field(str('newData',1,40)),runs:field(integer('newData',0,1000000)),wins:field("newData.isNumber() && newData.val() % 1 === 0 && newData.val() >= 0 && newData.val() <= newData.parent().child('runs').val()"),...other};
const trainer={'.write':auth,'.validate':required(['name','tp','runs','wins']),...commonRank,tp:field(integer('newData',0,1000000000))};
const horse={'.write':"auth != null && ((newData.exists() && newData.child('ownerUid').val() === auth.uid && $key === auth.uid + '_' + newData.child('horseId').val()) || (!newData.exists() && data.child('ownerUid').val() === auth.uid))",'.validate':required(['ownerUid','horseId','name','class','rp','runs','wins']),...commonRank,ownerUid:field("newData.val() === auth.uid"),horseId:field("newData.isString() && newData.val().matches(/^[A-Za-z0-9_-]{1,80}$/)"),class:field(cls('newData.val()')),rp:field(integer('newData',0,1000000))};
const rules={ [P]: {active:{$uid:active},rounds:{$kind:{$class:{$end:{'.read':"auth != null && $end.matches(/^[0-9]{13}$/) && ($kind === 'ordinary' || $kind === 'special') && "+cls('$class'),$uid:entry}}}},horseRanks:{'.indexOn':['rp'],'.read':"auth != null && query.orderByChild === 'rp' && query.limitToLast != null && query.limitToLast <= 50",$key:horse},trainerRanks:{'.indexOn':['tp'],'.read':"auth != null && query.orderByChild === 'tp' && query.limitToLast != null && query.limitToLast <= 50",$uid:trainer}} };
const dest=path.resolve(__dirname,'../spark-rtdb.fragment.json');fs.writeFileSync(dest,JSON.stringify(rules,null,2)+'\n');console.log(dest);
