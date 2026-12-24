'use strict';
// Run from the project root. The last argument optionally fetches the public JPL files.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const dir=process.argv[2];
if(!dir)throw Error('Specify a data folder and optionally --download');
fs.mkdirSync(dir,{recursive:true});
const data={};
for(const id of [401,402,505,506,601,602,603,604,605,606,607,608,609,701,702,703,704,705,801,802,808,901]){
  const file=path.join(dir,id+'.txt'),center=Math.floor(id/100)*100+99;
  if(process.argv.includes('--download')){
    const query=new URLSearchParams({format:'text'});
    for(const [key,v] of Object.entries({COMMAND:id,CENTER:'500@'+center,EPHEM_TYPE:'VECTORS',VEC_TABLE:2,CSV_FORMAT:'YES',
      REF_PLANE:'ECLIPTIC',TIME_TYPE:'TDB',START_TIME:'1900-01-01',STOP_TIME:'2101-01-02',STEP_SIZE:2400}))
      query.set(key,"'"+v+"'");
    cp.execFileSync('curl',['-fsSL','--retry','2','https://ssd.jpl.nasa.gov/api/horizons.api?'+query,'-o',file]);
  }
  const text=fs.readFileSync(file,'utf8');
  if(!text.includes('('+id+')')||!text.includes('('+center+')')||!text.includes('Ecliptic of J2000.0'))throw Error('Check response '+id);
  const rows=text.split('$$SOE')[1].split('$$EOE')[0].trim().split(/\r?\n/);
  if(rows.length!==2401)throw Error('Incomplete solution for '+id);
  data[id]=rows.flatMap((row,i)=>{
    const cols=row.split(','),values=cols.slice(2,8).map(Number);
    if(Math.abs(+cols[0]-(2415020.5+73415*i/2400))>1e-6||!values.every(Number.isFinite))throw Error('Epoch or vector mismatch '+id);
    return values.map((v,k)=>Math.round(v*(k<3?1000:1e8)));
  });
}
fs.writeFileSync('dist/moon-samples.js',"'use strict';\nconst MoonSamples="+JSON.stringify(data)+";\nif(typeof module==='object')module.exports=MoonSamples;\n");
