'use strict';
// Run from the project root with a folder of archive downloads, or --download.
// File prefixes suffice for the degree-truncated static fields.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const sources={
  "moon": "https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-5-rdr-v1/grail_1001/shadr/gggrx_0900c_sha.tab",
  "mars": "https://pds-geosciences.wustl.edu/mro/mro-m-rss-5-sdp-v1/mrors_1xxx/data/shadr/gmm3_120_sha.tab",
  "mercury": "https://pds-geosciences.wustl.edu/messenger/mess-h-rss_mla-5-sdp-v1/messrs_1001/data/shadr/jgmess_160a_sha.tab",
  "venus": "https://pds-geosciences.wustl.edu/mgn/mgn-v-rss-5-gravity-l2-v1/mg_5201/gravity/shgj180u.a01",
  "earth": "https://icgem.gfz-potsdam.de/getmodel/gfc/778a683780a5b0ad3163f4772b97b9075a0a13c389d2bd8ea3f891b64cfa383d/GGM05C.gfc",
  "titan": "https://zenodo.org/records/10808302/files/Durante2019.sh",
  "enceladus": "https://zenodo.org/records/10809142/files/Park2024.sh",
  "slr": "https://earth.gsfc.nasa.gov/sites/default/files/geo/slr-weekly/GSFC_SLR_5x5c61s61.txt"
};
const directory=process.argv[2];
if(!directory)throw Error('Supply a source folder, optionally followed by --download.');
function read(id){
  const file=path.join(directory,id+'.txt');
  if(process.argv.includes('--download')){
    fs.mkdirSync(directory,{recursive:true});
    cp.execFileSync('curl',['-fsSL','--retry','3',...(id==='slr'?[]:['--range','0-330000']),sources[id],'-o',file]);
  }
  return fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
}
const fields={
  moon:['Moon','GRGM900C',64,1738,4902.79996708864],
  earth:['Earth','GGM05C',48,6378.1363,398600.4415],
  mars:['Mars','GMM-3',48,3396,42828.37285418776],
  mercury:['Mercury','JGMESS160A',36,2440,22031.8686910908],
  venus:['Venus','MGNP180U',48,6051,324858.592079],
  titan:['Titan','Durante 2019',5,2575,8978.1383],
  enceladus:['Enceladus','Park 2024 · case 2',3,256.6,7.210443]
};
const numbers=line=>line.replace(/^gfc/,'').trim().replace(/D/g,'E').split(/[\s,]+/).map(Number);
function normalizer(l,m){
  let f=(2*l+1)*(m?2:1);
  for(let k=l-m+1;k<=l+m;k++)f/=k;
  return Math.sqrt(f);
}
const models={};
for(const [id,[name,model,L,R,gm]] of Object.entries(fields)){
  const coeff=[];
  for(const line of read(id)){
    if(!/^(gfc\s+|\s*)\d+[\s,]+\d+[\s,]+/.test(line))continue;
    const [l,m,c,s]=numbers(line);
    if(l<2||l>L)continue;
    if(coeff.length!==l*(l+1)+2*m-6||!Number.isFinite(c+s))throw Error(id+' '+line);
    const norm=['titan','enceladus'].includes(id)?normalizer(l,m):1;
    coeff.push(+((c/norm).toPrecision(10)),+((s/norm).toPrecision(10)));
  }
  if(coeff.length!==(L+1)*(L+2)-6)throw Error('Incomplete '+id);
  models[id]={name,model,L,R,gm,url:sources[id],coeff};
}
const rows=read('slr'),epochs=[];
if(!rows[1].startsWith('Version: 3 '))throw Error('Review SLR product notes before updating.');
for(let i=rows.indexOf('Product:')+1;i<rows.length;i+=20){
  const [mjd]=numbers(rows[i]);
  const date=new Date((mjd-40587)*86400000).toISOString().slice(0,10);
  if(date<'2023-01-01'||date>='2026-01-01')continue;
  const coeff=[];
  // Retain only complete degrees 2–5, omitting the separate 6,1 pair.
  for(let k=1;k<=18;k++){
    const [l,m,c,s]=numbers(rows[i+k]);
    if(l*(l+1)+2*m-6!==coeff.length||!Number.isFinite(c+s))throw Error('Bad SLR row.');
    coeff.push(c,s);
  }
  epochs.push({mjd,date,coeff});
}
if(epochs.length!==157||epochs.some((r,i)=>i&&r.mjd!==epochs[i-1].mjd+7))throw Error('Check weekly coverage '+epochs.length);
const data={revision:'gravity-1',models,slr:{url:sources.slr,version:3,epochs}};
fs.writeFileSync('dist/gravity-data.js',"'use strict';\nconst GravityData="+JSON.stringify(data)+";\nif(typeof module==='object')module.exports=GravityData;\n");
console.log(epochs[0].date,epochs.at(-1).date,epochs.length);
