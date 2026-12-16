'use strict';
// In-process transaction model for deterministic service tests. Not a substitute for the Firebase emulator.
class DB {
 constructor(){this.rows=new Map();this.serial=Promise.resolve();this.n=0;}
 collection(path){return new Query(this,path)}
 runTransaction(fn){const run=this.serial.then(async()=>{const writes=[];const tx={get:x=>x.get(),create:(r,v)=>writes.push(['create',r,v]),set:(r,v)=>writes.push(['set',r,v]),update:(r,v)=>writes.push(['update',r,v]),delete:r=>writes.push(['delete',r])};const value=await fn(tx);const rows=new Map(this.rows);for(const [op,r,v] of writes){if(op==='create'&&rows.has(r.path))throw Error('exists');if(op==='update'&&!rows.has(r.path))throw Error('missing');if(op==='delete')rows.delete(r.path);else rows.set(r.path,structuredClone(op==='update'?{...rows.get(r.path),...v}:v))}this.rows=rows;return value});this.serial=run.catch(()=>{});return run}
}
class Doc{
 constructor(db,path){this.db=db;this.path=path;this.id=path.split('/').at(-1)}
 collection(n){return new Query(this.db,this.path+'/'+n)}
 async get(){const v=this.db.rows.get(this.path);return {id:this.id,exists:v!==undefined,data:()=>v===undefined?undefined:structuredClone(v),ref:this}}
 async set(v){this.db.rows.set(this.path,structuredClone(v))}
}
class Query{
 constructor(db,path,filters=[],sort=[],max=Infinity){Object.assign(this,{db,path,filters,sort,max})}
 doc(id='auto'+ ++this.db.n){return new Doc(this.db,this.path+'/'+id)}
 where(k,op,v){return new Query(this.db,this.path,[...this.filters,[k,op,v]],this.sort,this.max)}
 orderBy(k,dir='asc'){return new Query(this.db,this.path,this.filters,[...this.sort,[k,dir]],this.max)}
 limit(n){return new Query(this.db,this.path,this.filters,this.sort,n)}
 async get(){const prefix=this.path+'/';let rows=[...this.db.rows].filter(([p])=>p.startsWith(prefix)&&!p.slice(prefix.length).includes('/')).map(([p,v])=>({p,v}));for(const [k,op,v] of this.filters)rows=rows.filter(x=>op==='=='?x.v[k]===v:op==='>'?x.v[k]>v:op==='<='?x.v[k]<=v:false);rows.sort((a,b)=>{for(const [k,d] of this.sort){const n=a.v[k]<b.v[k]?-1:a.v[k]>b.v[k]?1:0;if(n)return d==='desc'?-n:n}return (this.sort.at(-1)?.[1]==='desc'?-1:1)*(a.p<b.p?-1:a.p>b.p?1:0)});const docs=await Promise.all(rows.slice(0,this.max).map(x=>new Doc(this.db,x.p).get()));return {docs,size:docs.length}}
}
module.exports={DB};
