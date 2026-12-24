const fs=require('node:fs'),path=require('node:path'),z=require('node:zlib')
const rss='https://pds-geosciences.wustl.edu/grail/grail-l-rss-2-edr-v1/grail_0201/tdm/'
const cdr='https://pds-geosciences.wustl.edu/grail/grail-l-lgrs-3-cdr-v1/grail_0101/level_1b/'
function catalog(days,html){
 const doy=new Set(),k=[]
 for(const {day} of days){
  const d=day.replaceAll('-','_')
  const n=(Date.parse(day)-Date.UTC(2012,0,1))/86400000+1
  for(let i=n-1;i<=n;i++)doy.add(String(i).padStart(3,'0'))
  k.push(cdr+d+'/kbr1c_'+d+'_x_04.asc')
 }
 const t=Array.from(new Set(html.match(/gr[ab]lugf2012\d{3}_\w+\.tdm(?=<)/gi))).filter(f=>doy.has(f.slice(11,14))).sort().map(n=>rss+n)
 if(!t.length)throw Error('No tracking files listed')
 return [...k,...t]
}
module.exports={catalog}
if(require.main===module)(async()=>{
 const dir=process.argv[2],days=JSON.parse(z.gunzipSync(fs.readFileSync(path.join(dir,'survey.gz')))).days
 const listing=path.join(dir,'tdm-list.htm')
 if(!fs.existsSync(listing))fs.writeFileSync(listing,await (await fetch(rss)).text())
 const queue=catalog(days,fs.readFileSync(listing,'utf8'))
 let done=0,failed=[]
 console.log(queue.length,'products')
 async function next(){
  while(queue.length){
   const url=queue.shift(),file=path.join(dir,path.basename(url))
   if(fs.existsSync(file))continue
   for(let i=0;i<4;i++)try{
    const r=await fetch(url,{signal:AbortSignal.timeout(90000)})
    if(!r.ok)throw Error(r.status)
    const b=Buffer.from(await r.arrayBuffer())
    if(file.endsWith('.tdm')?!b.toString('ascii',0,16).startsWith('CCSDS_TDM'):!b.toString('ascii',0,2000).includes('HEADER'))throw Error('bad format')
    fs.writeFileSync(file,b)
    if(++done%100===0)console.log(done,'downloaded')
    break
   }catch(e){if(i===3){failed.push(url);console.log(file,e.message)}else await new Promise(resolve=>setTimeout(resolve,1500*(i+1)))}
  }
 }
 await Promise.all(Array.from({length:6},next))
 console.log(done,'downloaded',failed.length,'unavailable')
 if(failed.length)process.exitCode=1
})()
