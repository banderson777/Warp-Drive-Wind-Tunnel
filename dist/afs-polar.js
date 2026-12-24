'use strict';
const AFSPolar=(()=>{
 const catalog=typeof module==='object'?require('./afs-polar-index'):AFSPolarIndex;
 const places=[
  ['Shackleton Rim',-89.7668,-171.87],['South pole',-90,0],['Connecting Ridge',-89.4632,-137.49],
  ['de Gerlache Rim 2',-88.23,-64.6284],['Haworth',-86.7639,-22.777],
  ['Malapert Massif',-85.9948,-.23578],['Mons Mouton',-85.4266,31.74276],
  ['Nobile Rim 1',-85.4381,37.36667],['Slater Plain',-87.149,126.134],
  ['Mons Mouton Plateau',-84.232,29.926],['Shackleton Rim B',-89.5244,56.30993]
 ];
 const rad=Math.PI/180,R=1737400,demSize=1217,half=608;
 const terrainSource='https://pgda.gsfc.nasa.gov/data/LOLA_20mpp/LDEM_83S_10MPP_ADJ.TIF',imageRoot='https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/EXTRAS/BROWSE/NAC_POLE/NAC_POLE_SOUTH_CM_MAX/NAC_POLE_SOUTH_CM_MAX_P';
 const key=a=>[a.lat,a.lon,a.span].join('/');
 function check(a){
  if(!a||!Number.isFinite(a.lat)||a.lat< -90||a.lat> -84.05||!Number.isFinite(a.lon)||Math.abs(a.lon)>180||
     ![960,1920].includes(a.span)||a.digest!==undefined&&(typeof a.digest!=='string'||!(/^[a-f0-9]{64}$/).test(a.digest)))
   throw Error('Choose 84.05° to 90° south, longitude ±180° and a supported area size.');
 }
 function center(a){
  const r=2*R*Math.tan((90+a.lat)*rad/2);
  return [Math.round(r*Math.sin(a.lon*rad)),Math.round(r*Math.cos(a.lon*rad))];
 }
 // Projected grid offsets are metres. Convert mean Earth polar coordinates into DE421 principal axes.
 function position(x,y){
  const d=1+(x*x+y*y)/(4*R*R),u=y/(R*d),v=x/(R*d),w=1-2/d;
  const X=.999999873*u+.000329286*v-.000380869119*w;
  const Y=-.000329285422*u+.999999946*v+.00000157985579*w;
  const Z=.000380869619*u-.00000145444094*v+.999999927*w;
  return {lat:Math.atan2(Z,Math.hypot(X,Y))/rad,lon:Math.atan2(Y,X)/rad};
 }
 function axes(x,y){
  const d=1+(x*x+y*y)/(4*R*R),u=y/(R*d),v=x/(R*d),w=1-2/d;
  const lon=position(x,y).lon*rad,c=Math.cos(lon),s=Math.sin(lon);
  const ex=-.999999873*s-.000329285422*c,ey=-.000329286*s+.999999946*c,ez=.000380869119*s+.00000157985579*c;
  const a=d*(ey+v*ez/(1-w)),b=d*(ex+u*ez/(1-w));
  return [[a,b],[-b,a]];
 }
 const bands=[892,878,863,848].map(num=>catalog.filter(a=>a[0].startsWith(String(num))));
 const limits=[1.5,3,4.5,6].map(deg=>(2*R*Math.tan(deg*rad/2))**2);
 function imageAt(x,y){
  const dist=x*x+y*y,group=bands[dist<=limits[0]?0:dist<=limits[1]?1:dist<=limits[2]?2:3];
  const k=Math.floor(((Math.atan2(x,y)/(2*Math.PI)+1)%1)*group.length);
  return group[k];
 }
 async function unpack(buffer){
  const bytes=new Uint8Array(await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  if(bytes.length!==1048576)throw Error('Incomplete LOLA elevation block.');
  const floats=new Float32Array(512*512),u=new Uint8Array(floats.buffer);
  for(let j=0;j<512;j++){
   let prev=0;
   for(let k=0;k<2048;k++){
    prev=(prev+bytes[2048*j+k])&255;
    u[(j*512+(k%512))*4+3-(k>>9)]=prev;
   }
  }
  return floats;
 }
 async function retrieve(path){
  if(path.startsWith('image/')){
   const [,name,row,col,count]=path.split('/'),tile=catalog.find(a=>a[0]===name);
   const start=tile[5]+65536*(Number(row)*Math.ceil(tile[1]/256)+Number(col)),length=65536*Number(count);
   try{
    const response=await fetch('https://pds.mcp.nasa.gov/data/store/img/lunar_reconnaissance_orbiter/pds4/lroc/lro-l-lroc-5-rdr/LROLRC_2001/EXTRAS/BROWSE/NAC_POLE/NAC_POLE_SOUTH_CM_MAX/NAC_POLE_SOUTH_CM_MAX_P'+name+'.PYR.TIF',{
     headers:{Range:'bytes='+start+'-'+(start+length-1)},credentials:'omit',referrerPolicy:'no-referrer',
     mode:'cors',redirect:'error',signal:AbortSignal.timeout(20000)
    });
    if(response.status===206&&Number(response.headers.get('content-length'))===length)return response;
    await response.body?.cancel();
   }catch{/* Use the fixed-origin site relay if direct archive access is unavailable. */}
  }
  return fetch('/polar-data/'+path,{signal:AbortSignal.timeout(40000)});
 }
 async function reference(cx,cy,width,pixels){
  const nearby=places.some(([,lat,lon])=>{
   const [x,y]=center({lat,lon});
   return 2*Math.max(Math.abs(x-cx),Math.abs(y-cy))+width<=1930;
  });
  if(!nearby)return false;
  try{
   const entries=await (await fetch('/polar-reference.json',{signal:AbortSignal.timeout(8000)})).json();
   for(const item of entries){
    const [x,y]=center(item),dx=cx-x+(1930-width)/2,dy=y-cy+(1930-width)/2;
    if(dx<0||dy<0||dx+width>1930||dy+width>1930||!/^[a-f0-9]{64}$/.test(item.id))continue;
    const r=await fetch('/polar-data/reference/'+item.id,{signal:AbortSignal.timeout(30000)});
    if(!r.ok)continue;
    const data=new Uint8Array(await r.arrayBuffer());
    if(data.length!==1930**2)continue;
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),x=>x.toString(16).padStart(2,'0')).join('');
    if(hash!==item.id)continue;
    for(let j=0;j<width;j++){
     const start=(j+dy)*1930+dx;
     pixels.set(data.subarray(start,start+width),j*width);
    }
    return true;
   }
  }catch{/* The original PDS range reader also works without stored rasters. */}
  return false;
 }
 async function load(area,notify=()=>{},request=retrieve){
  check(area);
  const [cx,cy]=center(area),width=area.span+10,firstX=cx-width/2,firstY=cy+width/2;
  const pixels=new Uint8Array(width**2),heights=new Float32Array(demSize**2).fill(NaN);
  const jobs=[],sources=new Set(),map=new Map();
  // Windows may straddle geographic sectors or the pole itself.
  for(let j=0;j<width;j++){
   const y=firstY-j-.5;
   for(let i=0;i<width;i++){
    const x=firstX+i+.5,t=imageAt(x,y),u=Math.floor(x-t[3]),v=Math.floor(t[4]-y);
    if(u<0||v<0||u>=t[1]||v>=t[2])continue;
    const row=v>>8,col=u>>8,id=t[0]+'/'+row;
    let m=map.get(id);
    if(!m){m={t,row,min:col,max:col};map.set(id,m);}
    m.min=Math.min(m.min,col);m.max=Math.max(m.max,col);
   }
  }
  for(const {t,row,min,max} of map.values()){
   const [name,w,h,left,top]=t;
   sources.add(imageRoot+name+'.PYR.TIF');
   jobs.push(['image/'+name+'/'+row+'/'+min+'/'+(max-min+1),async buf=>{
    if(buf.byteLength!==65536*(max-min+1))throw Error('Incomplete NAC image row.');
    const block=new Uint8Array(buf);
    for(let j=Math.max(0,firstY-top+row*256);j<Math.min(width,firstY-top+Math.min(h,(row+1)*256));j++){
     const y=firstY-j-.5;
     for(let i=Math.max(0,left+min*256-firstX);i<Math.min(width,left+Math.min(w,(max+1)*256)-firstX);i++){
      const x=firstX+i+.5;
      if(imageAt(x,y)!==t)continue;
      const u=firstX+i-left,v=top-firstY+j;
      pixels[j*width+i]=block[((u>>8)-min)*65536+(v%256)*256+(u%256)];
     }
    }
   }]);
  }
  const x0=Math.floor((cx+216400)/10)-half,y0=Math.floor((216400-cy)/10)-half;
  for(let y=y0>>9;y<=((y0+2*half)>>9);y++){
   const first=x0>>9,count=((x0+2*half)>>9)-first+1;
   jobs.push(['dem/'+(85*y+first)+'/'+count,async (buf,header)=>{
    const lengths=(header||'').split(',').map(Number);
    if(lengths.length!==count||lengths.some(l=>!Number.isInteger(l)||l<=0)||lengths.reduce((u,v)=>u+v,0)+8*(count-1)!==buf.byteLength)
     throw Error('Invalid elevation block index.');
    let pos=0;
    for(let jx=0;jx<count;jx++){
    const floats=await unpack(buf.slice(pos,pos+lengths[jx])),a=(first+jx)*512-x0,b=y*512-y0;
    pos+=lengths[jx]+8;
    const lo=Math.max(0,-a),hi=Math.min(512,demSize-a);
    for(let j=Math.max(0,-b);j<Math.min(512,demSize-b);j++)
     heights.set(floats.subarray(512*j+lo,512*j+hi),(b+j)*demSize+a+lo);
    }
   }]);
  }
  const storage=typeof caches==='undefined'?null:caches.open('grp-nasa-polar-v1').catch(()=>null);
  let next=0,done=0;
  const imageCount=jobs.findIndex(j=>j[0].startsWith('dem/'));
  async function worker(limit){
   while(next<limit){
    const [path,apply]=jobs[next++];
    for(let trial=0;trial<5;trial++){
     try{
      const id='/polar-data/'+path,store=await storage;
      const cached=await store?.match(id).catch(()=>null);
      const result=cached||await request(path);
      if(!result.ok)throw Error('HTTP '+result.status);
      const data=await result.arrayBuffer();
      const lengths=result.headers.get('X-Grid-Lengths');
      await apply(data,lengths);
      if(store&&!cached)await store.put(id,new Response(data,{headers:lengths?{'X-Grid-Lengths':lengths}:{}})).catch(()=>{});
      break;
     }catch(err){
      if(trial===4&&path.startsWith('image'))throw Error('NASA LROC download failed ('+err.message+'). Retry or select a stored preset.');
      if(trial===4)throw Error('NASA '+(path.startsWith('dem')?'LOLA':'LROC')+' download failed ('+err.message+'). Retry this area.');
      await new Promise(resolve=>setTimeout(resolve,1000*2**trial));
     }
    }
    notify(++done,jobs.length);
   }
  }
  if(request===retrieve&&typeof self!=='undefined'&&await reference(cx,cy,width,pixels)){
   next=done=imageCount;
   notify(done,jobs.length);
  }else await Promise.all(Array.from({length:4},()=>worker(imageCount)));
  await worker(jobs.length);
  if(heights.some(h=>!Number.isFinite(h)||Math.abs(h)>12500))throw Error('Elevation coverage incomplete. Choose a center farther inside the mosaic.');
  const bytes=new Uint8Array(pixels.length+heights.byteLength);
  bytes.set(pixels);bytes.set(new Uint8Array(heights.buffer),pixels.length);
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  if(area.digest&&area.digest!==digest)throw Error('The archive samples changed. Load a new study to use the updated data.');
  return {area:{...area,digest},cx,cy,width,pixels,heights,x0,y0,sources:[terrainSource,...sources]};
 }
 function describe(area){
  check(area);
  const [cx,cy]=center(area),name=places.find(a=>a[1]===area.lat&&a[2]===area.lon)?.[0]||'Custom south polar area';
  const region={name,...position(cx,cy),me_lat:area.lat,me_lon:area.lon,cx,cy};
  const n=area.span/10+1,size=n*2-1;
  return {area,size,n,regions:[region],step:.01,radius:1737.4,source:'LROC NAC south CM MAX + LOLA 83S 10 m ADJ',sha256:area.digest,
   locate:(x,y)=>position(cx+1000*x,cy+1000*y),axes:(x,y)=>axes(cx+1000*x,cy+1000*y)};
 }
 function attach(d){
  const descriptor=describe(d.area),{size,n}=descriptor;
  const sample=(x,y)=>{
   const u=(d.cx+216400)/10-d.x0-.5+x*100,v=(216400-d.cy)/10-d.y0-.5-y*100;
   const a=Math.floor(u),b=Math.floor(v),s=u-a,t=v-b,k=a+demSize*b,h=d.heights;
   return (1-t)*((1-s)*h[k]+s*h[k+1])+t*((1-s)*h[k+demSize]+s*h[k+demSize+1]);
  };
  const tile=Float32Array.from({length:size**2},(_,i)=>sample((i%size-n+1)*.01,(n-1-Math.floor(i/size))*.01));
  descriptor.regions[0].sources=d.sources;
  const detection=classify(d,tile,n);
  return Object.assign(descriptor,{sample,tile,detection,raw:d});
 }
 function classify(d,h,n){
  const pixels=d.pixels,w=d.width,size=n*2-1,features=[],missing=new Uint8Array(n*n),hist=new Uint32Array(256);
  for(let j=0;j<pixels.length;j++)hist[pixels[j]]++;
  const quantile=f=>{
   let target=(pixels.length-hist[0])*f;
   for(let k=1;k<256;k++)if((target-=hist[k])<=0)return k;
   return 255;
  };
  const low=quantile(.015),high=Math.max(low+1,quantile(.99)),bright=quantile(.985),dark=quantile(.12);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const index=(n-1-j)*n+i;
   let invalid=0;
   for(let y=0;y<10;y++)for(let x=0;x<10;x++){
    const k=(j*10+y)*w+i*10+x;
    if(pixels[k]<=1)invalid++;
   }
   if(invalid)missing[index]=1;
   const k=(j+(n-1)/2)*size+i+(n-1)/2;
   const dirs=[1,-1,size,-size,size+1,size-1,1-size,-size-1];
   if(dirs.some(v=>h[k+v]<h[k]))continue;
   for(const radius of [2,3,4]){
    const rim=dirs.map((v,l)=>h[k+v*(l<4?radius:Math.round(.7071*radius))]-h[k]);
    const depth=rim.reduce((a,b)=>a+b)/8;
    if(depth>1.5&&rim.filter(v=>v>.5).length>=7){
     features.push({kind:'Crater candidate',east_m:i*10-(n-1)*5,north_m:(n-1)*5-j*10,radius_m:10*radius,depth_m:depth,bright_px:null,shadow_px:null});
     break;
    }
   }
  }
  // Maximum-brightness mosaic. This is a compact contrast screen, not shadow photometry.
  const seen=new Uint8Array(pixels.length);
  for(let i=0;i<pixels.length;i++){
   if(seen[i]||pixels[i]<bright||pixels[i]<dark+35)continue;
   const group=[i];seen[i]=1;
   let x=0,y=0;
   for(const k of group){
    x+=k%w;y+=Math.floor(k/w);
    for(const j of [k+1,k-1,k+w,k-w])if(!seen[j]&&Math.abs(j%w-k%w)<=1&&pixels[j]>=bright){seen[j]=1;group.push(j);}
   }
   const count=group.length;if(count<4||count>28)continue;
   x/=count;y/=count;
   if(x<6||x>=w-6||y<6||y>=w-6||group.some(k=>Math.hypot(k%w-x,Math.floor(k/w)-y)>3.6))continue;
   let shade=0;
   for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
    const v=pixels[(Math.round(y)+b)*w+Math.round(x)+a];
    if(v>1&&v<=dark)shade++;
   }
   if(shade>=9)features.push({kind:'Boulder candidate',east_m:x+.5-w/2,north_m:w/2-.5-y,radius_m:Math.max(2,Math.sqrt(count/Math.PI)),bright_px:count,shadow_px:shade,depth_m:null});
  }
  return {features,pixels,missing,low,high,missing_count:missing.reduce((a,b)=>a+b,0)};
 }
 function exclude(T,plan,cells){
  const {features,missing}=T.polar.detection,center=(T.polar.n-1)/2;
  for(const [i,v] of missing.entries())if(v)Object.assign(cells[i],{blocked:true,feature:'No usable image'});
  for(const f of features){
   const reach=f.radius_m+plan.clearance;
   for(let y=Math.max(-center,Math.floor((f.north_m-reach)/10));y<=Math.min(center,Math.ceil((f.north_m+reach)/10));y++)
    for(let x=Math.max(-center,Math.floor((f.east_m-reach)/10));x<=Math.min(center,Math.ceil((f.east_m+reach)/10));x++){
     if(Math.hypot(Math.max(0,Math.abs(10*x-f.east_m)-5),Math.max(0,Math.abs(10*y-f.north_m)-5))>reach)continue;
     const cell=cells[(y+center)*T.polar.n+x+center];cell.blocked=true;cell.feature??=f.kind;
    }
  }
 }
 function example(T,cells){
  const {area,n}=T.polar,c=(n-1)/2;
  // Two breadth-first passes within the largest traversable component.
  const visited=new Uint8Array(cells.length);
  function flood(start){
   const queue=[start];visited[start]=1;
   for(const i of queue)for(const j of [i-1,i+1,i-n,i+n]){
    if(j<0||j>=cells.length||Math.abs(j%n-i%n)>1||visited[j]||cells[j].blocked)continue;
    visited[j]=1;queue.push(j);
   }
   return queue;
  }
  let component=[];
  for(let i=0;i<cells.length;i++)if(!visited[i]&&!cells[i].blocked){
   const q=flood(i);if(q.length>component.length)component=q;
  }
  if(component.length<6)return null;
  visited.fill(0);
  const inset=i=>Math.min(i%n,n-1-i%n,Math.floor(i/n),n-1-Math.floor(i/n))>=Math.ceil(n*.09);
  const root=component.findLast(inset)??component.at(-1),path=flood(root);
  const length=new Int32Array(cells.length).fill(-1);length[root]=0;
  for(const i of path)for(const j of [i+1,i-1,i+n,i-n]){
   if(j>=0&&j<length.length&&Math.abs(j%n-i%n)<=1&&length[j]<0&&!cells[j].blocked)length[j]=length[i]+1;
  }
  const within=i=>length[i]>=2&&length[i]<=1.75*Math.hypot(root%n-i%n,Math.floor(root/n)-Math.floor(i/n));
  const xy=i=>[(i%n-c)/100,(Math.floor(i/n)-c)/100];
  const [x,y]=xy(root),[endX,endY]=xy(path.findLast(i=>inset(i)&&within(i))??path.findLast(within)??path.at(-1));
  return {region:0,rover:true,x,y,endX,endY,mast:2,speed:.25};
 }
 function preset(area){
  return {model:'polar-v1',area,focus:0,sigma:1,sites:[{region:0,rover:true,x:-.25,y:0,endX:.25,endY:0,speed:.25,mast:2}],
   plan:{slope:18,rough:3,detour:75,clearance:2,priority:'balanced',power:{capacity:1200,initial:95,reserve:15,base:12,drive:30,solar:200}}};
 }
 return {unpack,places,preset,example,load,position,axes,describe,attach,exclude,key,check};
})();
if(typeof module==='object')module.exports=AFSPolar;
