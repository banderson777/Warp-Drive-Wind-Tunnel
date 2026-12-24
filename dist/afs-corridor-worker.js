'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js','afs-fleet.js','afs-reference.js','afs-grail-data.js','afs-mission.js','afs-terrain-data.js','afs-terrain.js','afs-spice-index.js','afs-spice.js','afs-traverse.js','afs-polar-index.js','afs-polar.js','afs-impact.js','afs-region.js','afs-corridor.js');
let grid,last,version=0;
const notify=status=>postMessage({status});
onmessage=async({data})=>{
 const {action}=data;
 try{
  if(action==='auto'){
   const v=++version;
   if(data.route==null)return;
   const current=()=>version===v;
   try{
    await grid.pin(last[data.route].rows,storage=>postMessage({storage}),current);
    if(current())postMessage({storage:'Route imagery cached at 1 m per pixel.'});
   }catch(e){if(current())postMessage({storage:'Route cache incomplete. '+e.message});}
   return;
  }
  if(action==='pin'){
   version++;
   await grid.pin();postMessage({pinned:true});return;
  }
  if(action==='fine'){
   const {x,y,seq}=data,base=grid.sample(x/1000,y/1000);
   const fine=await AFSRegion.fineHeight(x,y,AFSPolar.unpack);
   postMessage({fine,base,seq});return;
  }
  if(action==='detail'){
   const pixels=await grid.detail(data.x,data.y);
   postMessage({pixels,seq:data.seq},[pixels.buffer]);return;
  }
  version++;last=null;
  const p=AFSCorridor.validate(data.config);
  if(p.region===2){
   grid=null;
   const atlas=await (await fetch('/polar-region.json')).json();
   const points=[p.start,p.end].map(AFSCorridor.coords);
   grid=await AFSRegion.open(atlas,points,notify);
  }else if(grid?.region!==p.region){
   grid=null;
   const atlas=await (await fetch('/corridor-atlas.json')).json();
   grid=await AFSCorridor.open(atlas,p.region,notify);
  }
  let result=await AFSCorridor.plan(grid,p,notify);
  if(result.error&&p.region===2&&grid.step===80&&result.error.startsWith('No connected')){
   notify('Checking for a wider detour across the south pole…');
   const atlas=await (await fetch('/polar-region.json')).json();
   const wide=await AFSRegion.open(atlas,[p.start,p.end].map(AFSCorridor.coords),notify,undefined,true);
   const next=await AFSCorridor.plan(wide,p,notify);
   if(!next.error){grid=wide;result=next;}
  }
  const {stats,digest,left,top,w,h,bytes}=grid;
  const map={stats,digest,left,top,w,h,bytes,region:p.region,step:grid.step||10};
  const image=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++){
   if(grid.flags[i]&8)continue;
   const v=Math.max(22,Math.min(224,grid.shade[i]*1.28-12));
   image[i*4]=v;image[i*4+1]=v;image[i*4+2]=v;image[i*4+3]=result.open[i]?255:125;
  }
  delete result.open;last=result.options;
  postMessage({result,map,image},[image.buffer]);
 }catch(e){postMessage({error:e.message,action,seq:data.seq});}
};
