'use strict';
const fs=require('node:fs'),path=require('node:path'),R=require('./dist/raw-timing'),F=require('./dist/flight-lab');
const dir=process.argv[2];
async function run(){
 const index=await Promise.all([R.edr+'level_0/',F.root+'level_1a/',F.root+'level_1b/'].map(async base=>{
  const page=await fetch(base);
  if(!page.ok)throw Error(base+' '+page.status);
  return [...new Set((await page.text()).match(/2012_\d\d_\d\d/g))].sort();
 }));
 if(index[0].length!==197||!index.every(a=>a.join()===index[0].join()))throw Error('Check archive coverage');
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'grail-days.json'),JSON.stringify(index[0]));
 const names=index[0].flatMap(day=>R.files(day)),pending=names.filter(n=>!fs.existsSync(path.join(dir,n)));
 let bytes=0,done=names.length-pending.length;
 async function download(){
  while(pending.length){
   const name=pending.shift(),day=name.slice(6,16),where=name.startsWith('gnv')?F.root+'level_1b/':name.startsWith('clk')?F.root+'level_1a/':R.edr+'level_0/';
   for(let count=0;count<3;count++){
    try{
     const res=await fetch(where+day+'/'+name,{signal:AbortSignal.timeout(60000)});
     if(!res.ok)throw Error('HTTP '+res.status);
     const b=Buffer.from(await res.arrayBuffer());
     if(!b.length||b.length>18000000||b[0]===60)throw Error('Unexpected size or header');
     fs.writeFileSync(path.join(dir,name),b);bytes+=b.length;done++;
     if(done%70===0)console.log(done,name,(bytes/1e6).toFixed()+' MB');
     break;
    }catch(e){if(count===2||e.message==='HTTP 404'){console.error(name,e.message);break;}
     await new Promise(resolve=>setTimeout(resolve,2000*(count+1)));
    }
   }
  }
 }
 await Promise.all(Array.from({length:5},download));
 console.log('Retrieved',done,'of',names.length);
}
run().catch(e=>{console.error(e);process.exitCode=1});
