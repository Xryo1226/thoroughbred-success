'use strict';
// Browser build of the same deterministic race and point engines used by the server prototype.
const fs=require('node:fs'),path=require('node:path'),base=path.resolve(__dirname,'..');
const eng=fs.readFileSync(path.join(base,'functions/race-engine.cjs'),'utf8').replace('module.exports=','window.TSSparkEngine=');
const core=fs.readFileSync(path.join(base,'functions/rank-core.cjs'),'utf8').replace("require('./race-engine.cjs')",'window.TSSparkEngine').replace('module.exports=','window.TSSparkRank=');
fs.writeFileSync(path.join(base,'spark-engine.js'),'/* Generated from race-engine.cjs and rank-core.cjs. Test-only client calculation. */\n(()=>{\n'+eng+'\n})();\n(()=>{\n'+core+'\n})();\n');
