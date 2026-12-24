'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js','afs-fleet.js','afs-reference.js','afs-grail-data.js','afs-spice-index.js','afs-spice.js','raw-timing.js?v=61','flight-lab.js?v=61');
onmessage=async({data:{config,refresh}})=>{
 try{
  const result=await FlightLab.run(config,status=>postMessage({status}),fetch,refresh);
  postMessage({result});
 }catch(e){postMessage({error:e.message});}
};
