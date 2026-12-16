'use strict';
// Assemble only explicitly allowed backend files into the dedicated deployment source.
const fs=require('node:fs'),path=require('node:path'),base=path.resolve(__dirname,'..'),dest=path.join(base,'beta-build');
fs.mkdirSync(dest,{recursive:true});
for(const name of ['rank-core.cjs','race-engine.cjs','rank-service.cjs','horse-proof.cjs','beta-service.cjs'])fs.copyFileSync(path.join(base,'functions',name),path.join(dest,name));
fs.copyFileSync(path.join(base,'beta/index.cjs'),path.join(dest,'index.cjs'));
const p=JSON.parse(fs.readFileSync(path.join(base,'functions/package.json'),'utf8'));p.name='thoroughbred-success-national-beta';delete p.scripts;
fs.writeFileSync(path.join(dest,'package.json'),JSON.stringify(p,null,2)+'\n');
console.log('beta-build: isolated deployment source ready');
