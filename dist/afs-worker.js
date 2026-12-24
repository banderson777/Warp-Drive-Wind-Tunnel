'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js','afs-tables.js','afs-codec.js','afs-rf.js');
onmessage=async({data})=>{
 try{postMessage({out:await AFSRF.run(data,async (n,prn,physics)=>postMessage({n,prn,physics}))});}
 catch(e){postMessage({error:e.message});}
};
