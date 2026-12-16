'use strict';
// Run only in the project owner's Cloud Shell. No service account key file needed.
// Uses gcloud's authenticated access token internally; never prints the token or signing key.
const crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const PROJECT='thoroughbred-success',DATABASE='ts-rank-beta';
const url='https://firestore.googleapis.com/v1/projects/'+PROJECT+'/databases/'+DATABASE+'/documents/tsRankBetaV1Config/main';
const mode=process.argv[2],int=v=>({integerValue:String(v)}),string=v=>({stringValue:v}),bool=v=>({booleanValue:v});
if(!['--open','--close','--status'].includes(mode)){console.error('Usage: node scripts/configure-beta.cjs --open|--close|--status');process.exit(1)}
async function main(){
 const token=execFileSync('gcloud',['auth','print-access-token','--quiet'],{encoding:'utf8'}).trim();
 if(!token)throw Error('Google Cloud Shellの認証を確認してください');
 const req=async(method,query='',fields)=>{const r=await fetch(url+query,{method,headers:{Authorization:'Bearer '+token,...(fields?{'Content-Type':'application/json'}:{})},...(fields?{body:JSON.stringify({fields})}:{})});const v=await r.json();if(!r.ok){if(r.status===404&&method==='GET')return null;throw Error('Firestore HTTP '+r.status+': '+(v.error?.status||'ERROR')+' / '+(v.error?.message||'').slice(0,220))}return v};
 const old=await req('GET');
 if(mode==='--status'){if(!old){console.log('テスト未設定');return}const f=old.fields;console.log(JSON.stringify({enabled:f.enabled?.booleanValue,expiresAt:new Date(Number(f.expiresAt?.integerValue)).toISOString(),memberCount:Number(f.memberCount?.integerValue),maxUsers:Number(f.maxUsers?.integerValue)},null,2));return}
 if(mode==='--close'){if(!old)throw Error('テスト設定がありません');await req('PATCH','?updateMask.fieldPaths=enabled&currentDocument.exists=true',{enabled:bool(false)});console.log('全国対戦の招待テストを停止しました。データは削除していません。');return}
 if(old)throw Error('既存のテスト設定があります。--status で確認してください。招待の再発行や期間延長は管理者と調整してください。');
 const now=Date.now(),expiresAt=now+48*3600000,code=crypto.randomBytes(12).toString('base64url');
 const fields={enabled:bool(true),expiresAt:int(expiresAt),openedAt:int(now),memberCount:int(0),maxUsers:int(32),inviteHash:string(crypto.createHash('sha256').update(code).digest('hex')),signingKey:string(crypto.randomBytes(48).toString('hex'))};
 await req('PATCH','?currentDocument.exists=false',fields);
 console.log('招待テストを開始しました（最大32名、48時間）。');console.log('招待コード（テスト参加者だけに共有）：'+code);console.log('終了日時 '+new Date(expiresAt).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}));
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
