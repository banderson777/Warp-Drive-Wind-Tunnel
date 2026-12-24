'use strict';
// Rebuild the compact optical geometry from the exact GNV1B pair used by the survey.
const fs=require('fs'),crypto=require('crypto'),z=require('zlib'),F=require('./dist/flight-lab');
const root=process.argv[2]+'/',meta=require('./dist/grail-manifest.json');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const packed=fs.readFileSync(root+'survey.gz');
if(hash(packed)!==meta.id)throw Error('Survey fingerprint mismatch');
const survey=JSON.parse(z.gunzipSync(packed)),data=[],stats=[];
const dot=(u,v)=>u.reduce((s,x,i)=>s+x*v[i],0);
for(const day of survey.days){
 const maps=['a','b'].map(id=>{
  const name='gnv1b_'+day.day.replaceAll('-','_')+'_'+id+'_04.asc';
  const bytes=fs.readFileSync(root+name);
  if(hash(bytes)!==day.hashes[name])throw Error('Orbit fingerprint mismatch '+name);
  return new Map(F.parse(name,bytes).rows.map(r=>[r.v[0],r.v.slice(1)]));
 });
 for(const row of day.rows){
  const [a,b]=maps.map(m=>m.get(row[6]));
  if(!a||!b)throw Error('Unmatched orbit epoch');
  const dr=a.slice(0,3).map((x,i)=>b[i]-x),dv=a.slice(3).map((x,i)=>1000*(b[i+3]-x));
  const range=Math.hypot(...dr),rate=dot(dr,dv)/range,transverse=Math.sqrt(Math.max(0,dot(dv,dv)-rate*rate));
  const q=Math.min(1,Math.max(0,-dot(dr,a)/(range*range)));
  const clearance=Math.hypot(...dr.map((x,i)=>a[i]+x*q))-1737.4;
  const values=[range,rate,transverse,clearance];
  values.forEach((x,j)=>{const s=stats[j]??={min:Infinity,max:-Infinity};s.min=Math.min(s.min,x);s.max=Math.max(s.max,x);});
  data.push([Math.round(range*10),Math.round(rate*1000),Math.round(transverse),Math.floor(clearance*2)]);
 }
}
// Signed second differences stored column-wise with a variable byte count.
const bytes=[];
for(let col=0;col<4;col++){
 let last=0,step=0;
 for(const row of data){
  const x=row[col],delta=x-last-step;
  step=x-last;last=x;
  let n=delta<0?-2*delta-1:2*delta;
  while(n>=128){bytes.push(128+n%128);n=Math.floor(n/128);}
  bytes.push(n);
 }
}
const buf=Buffer.from(bytes),record={survey:meta.id,count:data.length,sha:hash(buf),data:buf.toString('base64')};
const json=JSON.stringify(record)+'\n';
console.log(stats,record.sha,data.length,z.gzipSync(json).length);
fs.writeFileSync('dist/optical-geometry.json',json);
