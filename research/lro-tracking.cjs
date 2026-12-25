'use strict';
// Build compact measured residuals and model terms from lro-tracking.py output.
const fs=require('node:fs'),path=require('node:path'),F=require('../dist/flight-lab'),C=299792458;
const {epoch,windows,sources}=JSON.parse(fs.readFileSync(path.join(process.argv[2],'lro-reduced.json')));
const {step,force}=F.field({degree:180}),gm=require('../dist/afs-grail-data').models.grgm1200a.gm;
const round=(x,n=6)=>+x.toFixed(n);
const passes=windows.map(({grid,bins,totalRadio,radio,laser},index)=>{
 const states=[],integral=[0,0,0,0];
 let full,point,prev;
 for(const [t,...entry] of grid){
  const ref=entry.slice(0,6),et=epoch+t;
  if(!prev)full=point=ref;
  else{
   full=step(et-5,full,5,true);
   point=step(et-5,point,5,false);
  }
  // Use the potential difference of the force models to cancel the common
  // tidal approximation. Barycentric external potentials are supplied separately.
  const harmonics=force(et,ref,true).phi-force(et,ref,false).phi;
  const rates=[-gm*1e6/Math.hypot(...ref.slice(0,3)),harmonics,entry[6]*1e6,entry[7]*1e6].map(v=>v/C);
  if(prev)for(let k=0;k<4;k++)integral[k]+=2.5*(rates[k]+prev[k]);
  prev=rates;
  states.push([...integral,...[full,point].flatMap(y=>ref.slice(0,3).map((a,k)=>(y[k]-a)*1000))]);
 }
 const rows=bins.sort((a,b)=>a[3]-b[3]).map(([bin,kind,n,t,v,...u])=>{
  const x=(t-grid[0][0])/5,i=Math.floor(x),f=x-i;
  const values=states[i].map((a,k)=>a+(states[i+1][k]-a)*f);
  const project=k=>u.reduce((s,val,j)=>s+val*values[k+j],0);
  return [bin,kind,n,round(t),round(v),round(project(4)),round(project(7)),
   ...values.slice(0,4).map(z=>round(z,9))];
 });
 return {id:index+1,totalRadio,radio,laser,seed_s:grid[0][0],rows};
});
const result={format:'lro-rss-1',date:'2012-04-02',sources,passes};
const data=JSON.stringify(result);
fs.writeFileSync(path.resolve(__dirname,'../dist/lro-rss-data.js'),"'use strict';\nconst LRORSSData="+data+";\nif(typeof module==='object')module.exports=LRORSSData;\n");
console.log(data.length,'bytes',passes.map(p=>p.rows.length));
