'use strict';
importScripts('gravity-data.js','gravity.js','astronomy.browser.min.js','lunar.js','afs-tables.js','afs-codec.js','afs-rf.js','afs-bench.js','afs-holdover.js','afs-stability.js');
onmessage=async({data})=>{
 try{
  const runs=[];
  for(const file of data.files){
   if(file.size>64000000)throw Error('Choose a CSV file smaller than 64 MB.');
   runs.push(Stability.csv(await file.text(),data.labels));
  }
  postMessage({runs});
 }catch(e){postMessage({error:e.message});}
};
