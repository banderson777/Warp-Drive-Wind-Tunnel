'use strict';
importScripts('afs-polar-index.js','afs-polar.js');
onmessage=async({data})=>{
 try{
  const raster=await AFSPolar.load(data,(done,total)=>postMessage({done,total}));
  postMessage({raster},[raster.pixels.buffer,raster.heights.buffer]);
 }catch(e){postMessage({error:e.message});}
};
