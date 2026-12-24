'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js','afs-tables.js','afs-codec.js','afs-rf.js','afs-bench.js');
onmessage=async({data})=>{
 try{postMessage({result:await AFSBench.compare(data,(n,total)=>postMessage({n,total}))});}
 catch(e){postMessage({error:e.message});}
};
