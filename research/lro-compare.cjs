'use strict';
// Write the default held-out results and raw residual series to a chosen folder.
const C=require('../dist/afs-corrections'),R=require('../dist/afs-reality'),G=require('../dist/afs-ranging');
const S=require('../dist/afs-space'),V=require('../dist/lro-validation'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const p=V.preset(C,S,R,G),result=await C.run(p);
 const v=result.experiment.tracking.validation,out=process.argv[2]||'.';
 for(const k of ['summary','rows','stress','counts']){
  const rows=v[k],keys=Array.from(new Set(rows.flatMap(Object.keys)));
  fs.writeFileSync(path.join(out,'lro-'+k+'.csv'),[keys.join(','),...rows.map(r=>keys.map(key=>r[key]).join(','))].join('\n')+'\n');
 }
 console.table(v.stress);console.log(result.experiment.tracking.summary.find(r=>r.mask===2));
})().catch(e=>{console.error(e);process.exitCode=1;});
