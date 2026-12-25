'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js?v=81','afs-fleet.js','afs-reference.js',
 'afs-mission.js','afs-grail-data.js','afs-spice-index.js','afs-spice.js','afs-space.js?v=84','afs-ranging.js?v=84','afs-reality.js?v=84','afs-corrections.js?v=84');
onmessage=async({data})=>{
 try{
  const result=await AFSCorrections.run(data,progress=>postMessage({progress}));
  postMessage({result});
 }catch(e){postMessage({error:e.message});}
};
