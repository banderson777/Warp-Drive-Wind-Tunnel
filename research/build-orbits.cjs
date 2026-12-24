'use strict';
const fs=require('node:fs'),path=require('node:path'),K=require('../dist/kepler-fit'),S=require('../dist/afs-spice');
const base=require('../dist/grail-tracking.json'),dir=process.argv[2];
const streams=['a','b'].map(id=>JSON.parse(fs.readFileSync(path.join(dir,'od-'+id+'.json'))));
const hash=b=>require('crypto').createHash('sha256').update(b).digest('hex');
const raw=fs.readFileSync('research/orbit-sources.json','utf8').replaceAll('\r\n','\n'),sources=JSON.parse(raw);
const rows=[],offsets=[0,0],round=x=>x==null?null:+x.toPrecision(6);
for(const [key,n] of base.rows){
 const start=+key.split('/')[1],end=start+(n-1)*60,center=(start+end)/2,rotate=S.frame(center);
 const out=[key];
 for(const pad of [0,10800]){
 const solutions=[];
 for(const [id,stream] of streams.entries()){
  const data=[];
  while(offsets[id]<stream.length&&stream[offsets[id]].t<start-10800)offsets[id]++;
  for(let j=offsets[id];j<stream.length&&stream[j].t<=end+pad;j++){
   const r=stream[j];
   if(r.t>=start-pad&&(r.kind==='fit'||r.t>=start&&r.t<=end))data.push({...r,t:r.t-center,g:rotate(r.g.slice())});
  }
  const train=data.filter(r=>r.kind==='fit'),sol=K.solve(train),h=K.test(sol,data);
  solutions.push(sol);
  out.push([train.length,h.s,h.x,round(sol?.err),round(h.sRms),round(h.xRms),sol?.q.map(x=>+x.toPrecision(12))??null]);
 }
 const sigma=solutions.every(Boolean)?K.uncertainty(...solutions,Array.from({length:n},(_,i)=>start+i*60-center)):null;
 out.push(round(sigma));
 }
 rows.push(out);
}
const data={index:base.index,sources:hash(raw),files:sources.odf.length,records:sources.odf.reduce((s,f)=>s+f.total,0),rows};
fs.writeFileSync('dist/grail-orbits.json',JSON.stringify(data)+'\n');
console.log('SHA',hash(JSON.stringify(data)),rows.length,data.records);
for(const i of [1,4])for(const j of [0,3,4,5,6]){
 const a=rows.map(r=>j===6?r[i+2]:r[i][j]).filter(x=>x!=null).sort((a,b)=>a-b);
 console.log(i,j,a.length,[.1,.5,.9].map(p=>a[Math.floor(a.length*p)]));
}
console.log(rows.filter(r=>r[3]!==null).length,rows.find(r=>r[3]!=null&&r[1][5]&&r[2][5]));
