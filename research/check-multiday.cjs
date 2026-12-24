'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert/strict'),R=require('../dist/afs-reference');
const read=name=>fs.readFileSync(path.join(process.argv[2],name),'utf8').trim();
for(const field of ['glgm3','grgm1200a']){
 const [degree,gm,...coeff]=read(field+'.field').split(' ').map(Number);
 const exact=R.kernel({gm,degree,coeff},degree);
 const rows=read(field+'.samples').split('\n');
 assert.equal(rows.length,240);
 const errors=rows.map(row=>{
  const r=row.trim().split(' ').map(Number),a=Array(6).fill(0);
  exact(r,{c:1,s:0},a);
  return Math.hypot(...a.slice(3).map((v,k)=>v-r[3+k]))*1e9;
 });
 const rms=Math.sqrt(errors.reduce((s,x)=>s+x*x,0)/errors.length);
 console.log(field,'RMS, max acceleration discrepancy in micrometres/s²',rms,Math.max(...errors));
 assert(rms<5);
}
