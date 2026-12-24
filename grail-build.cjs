'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const R=require('./dist/raw-timing'),F=require('./dist/flight-lab');
const hash=v=>crypto.createHash('sha256').update(v).digest('hex');
const dir=process.argv[2],days=JSON.parse(fs.readFileSync(path.join(dir,'grail-days.json')));
const dest=path.join(dir,'survey-v2');
fs.mkdirSync(dest,{recursive:true});
function study(day){
 const p={...F.defaults,mission:'raw',...R.params,day,hours:24};
 const hashes={},products=F.files(p).map((name,j)=>{
  const bytes=fs.readFileSync(path.join(dir,name));
  hashes[name]=hash(bytes);
  return (j<2?F:R).parse(name,bytes).rows;
 });
 const digest=hash(Object.values(hashes).join('|'));
 const states=F.observations(p,[...products.slice(0,2),[],[],[]]);
 if(!states.length)throw Error('No matched GNV states');
 R.match(states,products);
 const {force}=F.field(p),rows=[];
 const speed2=y=>y[3]**2+y[4]**2+y[5]**2;
 const scale=1e9/299792458**2;
 let prev,arc=0,G,K,base;
 for(const s of states){
  if(s.delta==null){prev=null;continue;}
  const {a,b,t}=s;
  const g=(force(t,a,true).phi-force(t,b,true).phi)*scale;
  const k=(speed2(b)-speed2(a))*5e5*scale;
  if(!prev||prev.key!==s.clockArc||Math.abs(t-prev.t-60)>.1){arc++;G=K=0;base=s.delta;}
  else {G+=(g+prev.g)*(t-prev.t)/2;K+=(k+prev.k)*(t-prev.t)/2;}
  const minute=Math.floor((F.toUTC(t)-Date.parse(day))/60000);
  rows.push([minute,arc,+(s.delta-base).toFixed(8),+G.toFixed(12),+K.toFixed(12),Math.ceil(Math.max(s.raw[5],s.raw[6])),t]);
  prev={g,k,t,key:s.clockArc};
 }
 const starts=Array.from({length:24},(_,i)=>states.find(s=>F.toUTC(s.t)>=Date.parse(day)+i*36e5)?.t??null);
 return {day,digest,hashes,rows,starts};
}
const results=[];
for(const tag of days){
 const day=tag.replaceAll('_','-'),file=path.join(dest,day+'.json');
 if(!fs.existsSync(file)&&R.files(tag).every(name=>fs.existsSync(path.join(dir,name)))){
  try{fs.writeFileSync(file,JSON.stringify(study(day)));}catch(e){console.error(day,e.message);}
 }
 if(fs.existsSync(file))results.push(JSON.parse(fs.readFileSync(file)));
}
console.log(results.length,'days',results.reduce((n,x)=>n+x.rows.length,0),'epochs');
if(process.argv[3]==='pack'){
 const list=days.map(d=>d.replaceAll('_','-')).map(day=>results.find(x=>x.day===day)||{day,rows:[]});
 if(results.length!==197)throw Error('Check missing files before packing');
 const b=zlib.gzipSync(JSON.stringify({format:1,degree:90,days:list}),{level:9});
 const meta={id:hash(b),size:b.length};
 console.log(meta);fs.writeFileSync(path.join(dir,'survey.gz'),b);
 fs.writeFileSync('dist/grail-manifest.json',JSON.stringify(meta)+'\n');
}
