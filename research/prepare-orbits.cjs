'use strict';
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {odf,geometry,ephemeris}=require('./sband.cjs'),{products,root}=require('./fetch-sband.cjs');
const {tdm}=require('./build-tracking.cjs');
const hash=b=>require('crypto').createHash('sha256').update(b).digest('hex');
const dir=process.argv[2],read=n=>fs.readFileSync(path.join(dir,n)),de=read('de440s.bsp'),moon=ephemeris(de);
const sources={kernel:hash(de),odf:[],x:require('../dist/grail-tracking.json').sourceDigest};
assert.equal(sources.kernel,'c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2');
const data={a:new Map(),b:new Map()},days=new Set(require('../dist/grail-tracking.json').rows.map(x=>x[0].slice(0,10)));
function record(who,ms,id,kind,rate){
 if(!days.has(new Date(ms).toISOString().slice(0,10)))return;
 const {g,t,lt}=geometry(ms,id,moon),y=rate(lt);
 if(!Number.isFinite(y)||Math.abs(y)>5000)return;
 const key=kind+'/'+ms+'/'+id;
 if(!data[who].has(key))data[who].set(key,{kind,t,id,y,g});
}
for(const name of products(read('odf-list.htm').toString())){
 const b=read(name),who=name[2];
 try{
  const counts=odf(b,who,z=>record(who,z.ms,z.id,new Date(z.ms).getUTCMinutes()>=45?'hold':'fit',z.rate));
  sources.odf.push({url:root+name,sha256:hash(b),...counts});
 }catch(e){console.log(name);throw e;}
}
console.log('S band',data.a.size,data.b.size);
const xfile=fs.readFileSync('research/tracking-sources.json','utf8').replaceAll('\r\n','\n');
assert.equal(hash(xfile),sources.x);
for(const source of JSON.parse(xfile)){
 if(!source.url.endsWith('.tdm')||source.excluded)continue;
 const name=path.basename(source.url),b=read(name);
 assert.equal(hash(b),source.sha256);
 const q=tdm(name,b);
 for(let ms=Math.ceil((q.start-30000)/60000)*60000+30000;ms<q.end;ms+=60000)
  record(name[2],ms,q.station,'x',()=>q.at(ms));
}
fs.writeFileSync('research/orbit-sources.json',JSON.stringify(sources,null,1)+'\n');
for(const who of ['a','b']){
 const rows=Array.from(data[who].values()).sort((a,b)=>a.t-b.t);
 fs.writeFileSync(path.join(dir,'od-'+who+'.json'),JSON.stringify(rows));
 console.log(who,rows.length);
}
