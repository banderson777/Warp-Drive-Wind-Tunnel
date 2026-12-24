'use strict';
const fs=require('node:fs'),path=require('node:path');
const root='https://pds-geosciences.wustl.edu/grail/grail-l-rss-2-edr-v1/grail_0201/odf/';
function products(html){
 return [...new Set(html.match(/gr[ab]lugf2012_\d{3}_\w+\.odf(?=<)/gi))].filter(n=>{
  const d=Number(n.slice(12,15));
  return d>=56&&d<=151||d>=237&&d<=351;
 }).sort();
}
module.exports={root,products};
if(require.main===module)(async()=>{
 const dir=process.argv[2],listing=path.join(dir,'odf-list.htm');
 const kernel=path.join(dir,'de440s.bsp');
 if(!fs.existsSync(kernel)){
  const r=await fetch('https://naif.jpl.nasa.gov/pub/naif/generic_kernels/spk/planets/de440s.bsp');
  if(!r.ok)throw Error('DE440s HTTP '+r.status);
  const b=Buffer.from(await r.arrayBuffer());
  if(require('crypto').createHash('sha256').update(b).digest('hex')!=='c1c7feeab882263fc493a9d5a5b2ddd71b54826cdf65d8d17a76126b260a49f2')throw Error('Check DE440s version');
  fs.writeFileSync(kernel,b);
 }
 if(!fs.existsSync(listing))fs.writeFileSync(listing,await (await fetch(root)).text());
 const queue=products(fs.readFileSync(listing,'utf8'));
 if(queue.length<100)throw Error('Incomplete ODF directory');
 let n=0;
 console.log(queue.length,'files');
 async function download(){
  while(queue.length){
   const name=queue.shift(),file=path.join(dir,name);
   if(fs.existsSync(file))continue;
   for(let i=0;i<4;i++)try{
    const r=await fetch(root+name,{signal:AbortSignal.timeout(90000)});
    if(!r.ok)throw Error(r.status);
    const b=Buffer.from(await r.arrayBuffer());
    if(!b.length||b.length%36)throw Error('Bad ODF length');
    fs.writeFileSync(file,b);
    if(++n%100===0)console.log(n);
    break;
   }catch(e){if(i===3)throw Error(name+' '+e.message);await new Promise(r=>setTimeout(r,1000*(i+1)));}
  }
 }
 await Promise.all(Array.from({length:6},download));
 console.log('Downloaded',n);
})();
