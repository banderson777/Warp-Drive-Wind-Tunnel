'use strict';
// Two bits per matched epoch. GNV1B positions and the Sun vector are both in lunar PA.
const fs=require('fs'),crypto=require('crypto'),z=require('zlib'),F=require('./dist/flight-lab');
const A=require('./dist/astronomy.browser.min'),S=require('./dist/afs-spice');
const root=process.argv[2]+'/',meta=require('./dist/grail-manifest.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const packed=fs.readFileSync(root+'survey.gz');
if(hash(packed)!==meta.id)throw Error('Survey fingerprint mismatch');
const survey=JSON.parse(z.gunzipSync(packed)),states=[];
for(const day of survey.days){
 const maps=['a','b'].map(id=>{
  const name='gnv1b_'+day.day.replaceAll('-','_')+'_'+id+'_04.asc';
  const bytes=fs.readFileSync(root+name);
  if(hash(bytes)!==day.hashes[name])throw Error('Orbit fingerprint mismatch '+name);
  return new Map(F.parse(name,bytes).rows.map(r=>[r.v[0],r.v.slice(1,4)]));
 });
 for(const row of day.rows){
  const t=row[6],time=A.MakeTime(new Date(F.toUTC(t))),m=A.GeoMoon(time),e=A.HelioVector('Earth',time);
  const sun=['x','y','z'].map(k=>-e[k]-m[k]),norm=Math.hypot(...sun);
  const u=S.frame(t)([...sun.map(x=>x/norm),0,0,0]);
  let mask=0;
  maps.forEach((map,j)=>{
   const p=map.get(t);
   if(!p)throw Error('Unmatched orbit epoch');
   const along=p.reduce((s,x,i)=>s+x*u[i],0);
   if(along<0&&Math.hypot(...p.map((x,i)=>x-along*u[i]))<1737.4)mask|=1<<j;
  });
  states.push(mask);
 }
}
const buf=Buffer.alloc(Math.ceil(states.length/4));
states.forEach((m,i)=>buf[i>>2]|=m<<(2*(i%4)));
const record={survey:meta.id,count:states.length,sha:hash(buf),data:buf.toString('base64')};
const json=JSON.stringify(record)+'\n';
console.log([0,1,2,3].map(x=>states.filter(m=>m===x).length),record.sha,z.gzipSync(json).length);
fs.writeFileSync('dist/comb-shadow.json',json);
