'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js','afs-fleet.js','afs-reference.js','afs-mission.js');
onmessage=async({data})=>{
 try{
  if(data.orbitSource==='grail'||(data.harmonics&&data.fieldModel&&data.fieldModel!=='legacy'))importScripts('afs-grail-data.js');
  if(data.surface)importScripts('afs-terrain-data.js','afs-terrain.js');
  if(data.surface?.model==='polar-v1'){
   importScripts('afs-polar-index.js','afs-polar.js');
   AFSTerrain.install(data.polarRaster);delete data.polarRaster;
  }
  if(data.surface?.model==='nac-v1')importScripts('afs-nac-data.js');
  if(data.surface&&data.surface.model!=='lola-pa64-v1')importScripts('afs-dem128.js','afs-routes.js','afs-traverse.js');
  AFSMission.validate(data);
  let tracks;
  if(data.orbitSource?.startsWith('spice-')){
   importScripts('afs-spice-index.js','afs-spice.js');
   tracks=await AFSSpice.load(data,AFSMission.schedule(data),status=>postMessage({status}));
   postMessage({status:data.surface?.plan?'Searching rover paths and comparing AFS fixes…':tracks.meta.mode+' · computing navigation fixes…'});
  }
  const result=AFSMission.run(data,progress=>postMessage({progress}),1,tracks);
  postMessage({result},[result.sky.buffer]);
 }catch(e){postMessage({error:e.message});}
};
