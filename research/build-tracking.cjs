'use strict'
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const F=require('../dist/flight-lab'),O=require('../dist/optical'),R=require('../dist/redshift')
const S=require('../dist/afs-spice'),A=require('../dist/astronomy.browser.min')
const {catalog}=require('./fetch-tracking.cjs'),m=require('../dist/grail-manifest.json')
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex')
const dot=(x,y)=>x.reduce((s,v,i)=>s+v*y[i],0),sub=(x,y)=>x.map((v,i)=>v-y[i])
const norm=x=>Math.hypot(...x),unit=x=>x.map(v=>v/norm(x)),c=299792.458
// NASA NAIF earth_topo_260814.tf, station coordinates rounded to km.
const sites={14:[-2354,-4641,3677],15:[-2354,-4642,3677],24:[-2355,-4647,3669],
 25:[-2355,-4647,3669],26:[-2355,-4647,3669],34:[-4461,2682,-3674],
 43:[-4461,2682,-3675],45:[-4461,2683,-3674],54:[4849,-361,4115],55:[4850,-361,4114],
 63:[4849,-360,4115],65:[4849,-360,4115]}
function ground(t,utc,dss){
 const time=A.MakeTime(new Date(utc+1280)),moon=A.GeoMoon(new Date(utc))
 const [x,y,z]=sites[dss],a=A.SiderealTime(time)*Math.PI/12
 const v=A.RotateVector(A.Rotation_EQD_EQJ(time),new A.Vector(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z,time))
 return S.frame(t)([...['x','y','z'].map(k=>v[k]-moon[k]*149597870.7),0,0,0]).slice(0,3)
}
function hiddenFraction(u,v,n,va,vb){
 const zero=[0,0,0],g=[...va.map(x=>-x),...vb],basis=[]
 const remove=x=>basis.reduce((r,q)=>sub(r,q.map(a=>a*dot(q,r))),x)
 for(const row of [[...u,...zero],[...zero,...v],[...n.map(x=>-x),...n]]){
  const q=remove(row)
  if(norm(q)>1e-10)basis.push(unit(q))
 }
 return norm(remove(g))/norm(g)
}
function tdm(name,b){
 const text=b.toString('ascii'),field=k=>text.match(new RegExp('^'+k+' + = (\\S+)','m'))?.[1]
 const who=name[2].toUpperCase(),station=+name.slice(-8,-6),offset=+field('FREQ_OFFSET')
 assert(sites[station]&&field('PARTICIPANT_1')==='GRAIL-'+who&&field('PARTICIPANT_2')==='DSS-'+station,name)
 assert(field('TIME_SYSTEM')==='UTC'&&field('TIMETAG_REF')==='RECEIVE'&&field('RECEIVE_BAND')==='X'&&
  +field('INTEGRATION_INTERVAL')===1&&field('INTEGRATION_REF')==='MIDDLE'&&offset===(who==='A'?8451600000:8451800000),name)
 assert(text.trimEnd().endsWith('DATA_STOP')&&text.split('DATA_START').length===2,name)
 const start=Date.parse(field('START_TIME')+'Z'),end=Date.parse(field('STOP_TIME')+'Z')
 assert(end>=start&&end-start<86400000)
 const data=new Float64Array(1+(end-start)/1000).fill(NaN)
 let records=0,last=-1
 for(const [,tag,f] of text.matchAll(/^RECEIVE_FREQ_2\s*=\s*(\S+)\s+(\S+)/gm)){
  const i=(Date.parse(tag+'Z')-start)/1000
  assert(Number.isInteger(i)&&i>last&&i<data.length&&Number.isFinite(+f),name)
  data[i]=c*1000*(+f)/offset
  records++;last=i
 }
 assert(records&&records===text.match(/^RECEIVE_FREQ_2/gm).length&&last===data.length-1,name)
 return {name,station,who,start,end,records,at(ms){
  const i=(ms-start)/1000,j=Math.floor(i)
  if(Math.abs(data[j])>5500||Math.abs(data[j+1]-data[j])>4)return NaN
  return data[j]+(i-j)*(data[j+1]-data[j])
 }}
}
// Eliminate intercept and linear drift separately on each unbroken pass.
// A common multiplicative speed error is only a diagnostic submodel.
function fit(rows){
 let xy=0,xx=0,count=0,passes=0
 for(let i=0,j;i<rows.length;i=j){
  j=i+1
  while(j<rows.length&&rows[j][0]===rows[i][0]&&rows[j][1]===rows[j-1][1]+60)j++
  if(j-i<10)continue
  const cut=rows.slice(i,j),n=cut.length,t=cut.map((r,k)=>k-(n-1)/2)
  const residual=k=>{
   const x=cut.map(r=>r[k]),avg=x.reduce((s,v)=>s+v,0)/n,slope=dot(x,t)/dot(t,t)
   return x.map((v,h)=>v-avg-slope*t[h])
  }
  const x=residual(2),y=residual(3)
  xy+=dot(x,y);xx+=dot(x,x);count+=n;passes++
 }
 return {count,passes,gain:xx>1e-12?xy/xx:null}
}
const avg=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null
const round=x=>x==null?null:+x.toPrecision(7)
function build(dir){
 const read=name=>fs.readFileSync(path.join(dir,name)),bytes=read('survey.gz')
 assert.equal(hash(bytes),m.id)
 const index=JSON.parse(require('node:zlib').gunzipSync(bytes)),windows=O.windows(index,R.settings())
 const products=catalog(index.days,read('tdm-list.htm').toString()),sources=[],tracks=[],rows=[]
 for(const url of products.filter(x=>x.endsWith('.tdm'))){
  const name=path.basename(url),b=read(name)
  if(/INTEGRATION_INTERVAL\s*= 10\.000/.test(b.toString('ascii',0,900))){
   sources.push({url,sha256:hash(b),excluded:'10 s integration'});continue
  }
  const p=tdm(name,b)
  tracks.push(p);sources.push({url,sha256:hash(b),records:p.records})
 }
 for(const day of index.days){
  const code=day.day.replaceAll('-','_'),start=Date.parse(day.day)
  const nav=['a','b'].map(id=>{
   const name='gnv1b_'+code+'_'+id+'_04.asc',b=read(name)
   assert.equal(hash(b),day.hashes[name])
   return new Map(F.parse(name,b).rows.map(({v})=>[v[0],v]))
  })
  const url=products.find(u=>u.endsWith('kbr1c_'+code+'_x_04.asc')),name=path.basename(url),b=read(name),p=F.parse(name,b)
  sources.push({url,sha256:hash(b),records:p.expected,rejected:p.rejected})
  // Screen before interpolation. Preserve gaps and break the pass at exclusions.
  const clean=[],bad=new Set()
  p.rows.forEach(({v,arc},i)=>{
   const prev=p.rows[i-1]
   if(Math.abs(v[2])>50||prev&&prev.arc===arc&&Math.abs(v[2]-prev.v[2])>.2*(v[0]-prev.v[0]))
    for(let j=i-2;j<=i+2;j++)bad.add(j)
  })
  let run=0
  p.rows.forEach(({v,arc},i)=>{
   if(bad.has(i))return
   if(i===0||bad.has(i-1)||arc!==p.rows[i-1].arc)run++
   clean.push({v,arc:run})
  })
  sources.at(-1).screened=p.rows.length-clean.length
  const passes=tracks.filter(a=>a.end>=start-60000&&a.start<start+86460000)
  for(const w of windows.filter(a=>a.day===day.day)){
   const k=[],d=[],both=[],hidden=[],errors=[]
   for(let i=w.from;i<=w.from+w.minutes;i++){
    const t=day.rows[i][6],utc=F.toUTC(t),[a,b]=nav.map(x=>x.get(t))
    assert(a&&b)
    const ra=a.slice(1,4),rb=b.slice(1,4),n=unit(sub(rb,ra)),va=a.slice(4),vb=b.slice(4)
    const link=F.bracket(clean,t),z=link?.v
    if(z){
     const calc=dot(n,sub(vb,va))*1000,obs=z[2]+z[5]+z[8]
     errors.push(Math.abs(calc-obs)*1e6);k.push([link.arc,t,calc,obs])
    }
    const live=passes.filter(q=>q.start<=utc+1500&&q.end>=utc+1100)
    for(const l of live.filter(q=>q.who==='A')){
     const r=live.find(q=>q.who==='B'&&q.station===l.station)
     if(!r)continue
     const s=ground(t,utc,l.station),da=sub(s,ra),db=sub(s,rb)
     const fa=l.at(utc+1000*norm(da)/c),fb=r.at(utc+1000*norm(db)/c)
     if(!Number.isFinite(fa-fb))continue
     const u=unit(da),v=unit(db)
     const record=[l.name+r.name,t,1000*(dot(u,va)-dot(v,vb)),fa-fb]
     d.push(record)
     if(z){both.push([record[0]+link.arc,...record.slice(1)]);hidden.push(hiddenFraction(u,v,n,va,vb))}
     break
    }
   }
   const kd=fit(k),dd=fit(both)
   rows.push([w.key,w.minutes+1,d.length,k.length,both.length,dd.count,kd.count,dd.gain===null?null:+dd.gain.toPrecision(10),kd.gain===null?null:+kd.gain.toPrecision(10),round(avg(errors)),round(avg(hidden))])
  }
 }
 const manifest=JSON.stringify(sources,null,1)+'\n'
 const data={index:m.id,sourceDigest:hash(manifest),tdm:tracks.length,kbr:index.days.length,rows}
 fs.writeFileSync('research/tracking-sources.json',manifest)
 fs.writeFileSync('dist/grail-tracking.json',JSON.stringify(data)+'\n')
 console.log(rows.length,hash(fs.readFileSync('dist/grail-tracking.json')),rows[0])
}
module.exports={fit,hiddenFraction,tdm}
if(require.main===module)build(process.argv[2])
