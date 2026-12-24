'use strict';
const AFSRegion=(()=>{
 const R=1737400,edge=304000,rad=Math.PI/180,maxRadius=2*R*Math.tan(5*rad);
 const project=(south,east)=>{
  if(!Number.isFinite(south)||south<80||south>90||!Number.isFinite(east)||Math.abs(east)>180)throw Error('Enter latitude 80–90° S and longitude −180–180° E.');
  const d=2*R*Math.tan((90-south)*rad/2);
  return [Math.round(d*Math.sin(east*rad)),Math.round(d*Math.cos(east*rad))];
 };
 const degrees=([x,y])=>[90-2*Math.atan(Math.hypot(x,y)/(2*R))/rad,Math.atan2(x,y)/rad];
 const valid=pt=>Array.isArray(pt)&&pt.length===2&&pt.every(Number.isInteger)&&Math.hypot(...pt)<=maxRadius+1;
 const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
 async function reader(atlas,request=path=>fetch(path,{signal:AbortSignal.timeout(60000)})){
  const stats={hits:0,stored:0,requests:0,bytes:0,images:0,dem:0};
  const store=typeof caches==='undefined'?null:await caches.open('grp-region-v1').catch(()=>null);
  const source={};
  async function read(k){
   const {id,size}=atlas.tiles[k],url='/polar-data/atlas/'+id;
   const cached=await store?.match(url).catch(()=>null);
   let b=cached&&await cached.arrayBuffer();
   if(b&&b.byteLength===size&&await sha(b)===id)stats.hits++;
   else for(let attempt=0;attempt<3;attempt++)try{
    const response=await request(url);
    if(!response.ok)throw Error('Block unavailable · HTTP '+response.status);
    b=await response.arrayBuffer();
    if(b.byteLength!==size||await sha(b)!==id)throw Error('Block verification failed.');
    if(store)try{await store.put(url,new Response(b));stats.stored++;}catch{}
    stats.requests++;stats.bytes+=size;break;
   }catch(e){
    if(attempt===2)throw Error('Polar tile '+k+' · '+e.message+' Retry to reuse the verified blocks.');
    await new Promise(r=>setTimeout(r,600*(attempt+1)));
   }
   source[k]=id;
   const raw=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
   if(k==='overview')return new Uint8Array(raw);
   const n=k.startsWith('1/')?950:475,z=new Int16Array(raw,0,n*n),image=new Uint8Array(raw,2*n*n);
   if(image.length!==(n*.8)**2)throw Error('Invalid paired tile.');
   for(let i=1;i<z.length;i++)if(i%n)z[i]+=z[i-1];
   stats.images++;stats.dem++;
   return {z,image};
  }
  return {read,source,stats};
 }
 async function open(atlas,points,notify=()=>{},request,global=false){
  const {read,source,stats}=await reader(atlas,request);
  const digest=await sha(new TextEncoder().encode(JSON.stringify(atlas)));
  const [[x,y],[u,v]]=points,dist=Math.max(Math.abs(x-u),Math.abs(y-v));
  const coarse=global||dist>110000,step=coarse?320:80;
  const outside=coarse?1900:7600;
  const side=coarse?1900:Math.max(260,Math.ceil(dist/step*1.24)+190);
  const w=side,h=side;
  const origin=c=>Math.max(0,Math.min(outside-side,Math.floor(c/step-side/2)));
  const left=origin(edge+(x+u)/2)*step-edge,top=edge-origin(edge-(y+v)/2)*step;
  const point=i=>[left+step*(i%w+.5),top-step*(Math.floor(i/w)+.5)];
  const cell=(x,y)=>{const a=Math.floor((Math.min(edge-1,Math.max(-edge,x))-left)/step),b=Math.floor((top-Math.min(edge,Math.max(-edge+1,y)))/step);return a<0||b<0||a>=w||b>=h?-1:a+b*w;};
  const memory=new Map(),pending=new Map();
  async function tile(id){
   if(!pending.has(id))pending.set(id,read(id).then(data=>memory.set(id,data)).catch(e=>{pending.delete(id);throw e;}));
   return pending.get(id);
  }
  async function batch(ids,tag){
   const queue=[...ids].filter(k=>!memory.has(k));let i=0,done=0;
   async function run(){
    while(i<queue.length){await tile(queue[i++]);notify(tag+' · '+(++done)+' / '+queue.length);}
   }
   await Promise.all(Array.from({length:5},run));
  }
  function around(set,x,y,r,level=1){
   const span=level===1?76000:152000,n=level===1?8:4;
   for(let a=Math.max(0,Math.floor((x+edge-r)/span));a<=Math.min(n-1,Math.floor((x+edge+r)/span));a++)
   for(let b=Math.max(0,Math.floor((edge-y-r)/span));b<=Math.min(n-1,Math.floor((edge-y+r)/span));b++)set.add(level+'/'+a+'/'+b);
  }
  const ids=new Set();
  around(ids,left+w*step/2,top-h*step/2,w*step/2+5200,coarse?4:1);
  await batch(ids,'Stitching WAC imagery and LOLA elevations');
  const native=Array(64),overview=Array(16);
  function refresh(){
   for(const [key,t] of memory){
    const [level,a,b]=key.split('/').map(Number);
    if(level===1)native[a+8*b]=t;else overview[a+4*b]=t;
   }
  }
  refresh();
  function terrain(i,j,wide){
   const n=wide?475:950,num=wide?4:8;
   i=Math.min(num*n-1,Math.max(0,i));j=Math.min(num*n-1,Math.max(0,j));
   const block=(wide?overview:native)[Math.floor(i/n)+num*Math.floor(j/n)];
   if(!block)throw Error('A required terrain block is missing.');
   return block.z[i%n+j%n*n]/4;
  }
  function photo(x,y,wide){
   const n=wide?380:760,num=wide?4:8,scale=wide?400:100;
   const i=Math.floor((x+edge)/scale),j=Math.floor((edge-y)/scale);
   if(i<0||j<0||i>=num*n||j>=num*n)return 0;
   const block=(wide?overview:native)[Math.floor(i/n)+num*Math.floor(j/n)];
   return block.image[i%n+n*(j%n)];
  }
  function sample(x,y){
   const u=(x*1000+edge)/80-.5,v=(edge-y*1000)/80-.5,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
   if(u< -1||v< -1||u>7600||v>7600)return NaN;
   return (1-t)*((1-s)*terrain(i,j,false)+s*terrain(i+1,j,false))+t*((1-s)*terrain(i,j+1,false)+s*terrain(i+1,j+1,false));
  }
  const flags=new Uint8Array(w*h),shade=new Uint8Array(w*h),height=new Float32Array(w*h),slopes=new Float32Array(w*h),rough=new Float32Array(w*h);
  for(let i=0;i<w*h;i++){
   const [a,b]=point(i);
   if(a*a+b*b>(maxRadius+step*.72)**2){flags[i]=8;continue;}
   shade[i]=photo(a,b,coarse);
   height[i]=terrain(Math.floor((a+edge)/step),Math.floor((edge-b)/step),coarse);
  }
  const dirs=[1,w,w-1,w+1];
  for(let i=0;i<w*h;i++){
   if(flags[i])continue;
   let grade=0,r=0;
   for(const k of dirs){
    if(k!==w&&(i%w===0||i%w===w-1))continue;
    if(i-k<0||i+k>=w*h||flags[i-k]||flags[i+k])continue;
    const a=height[i+k]-height[i],b=height[i-k]-height[i];
    grade=Math.max(grade,Math.abs(a)/(k===1||k===w?step:step*Math.SQRT2),Math.abs(b)/(k===1||k===w?step:step*Math.SQRT2));
    r=Math.max(r,Math.abs(a+b)/2);
   }
   slopes[i]=Math.atan(grade)/rad;rough[i]=r;
  }
  async function prepare(tracks){
   const needed=new Set();
   for(const t of tracks)for(const [a,b] of t)around(needed,a*1000,b*1000,5600);
   await batch(needed,'Loading native terrain for AFS horizons');refresh();
  }
  // Recheck the proposed segments with the native elevation model before reporting.
  function checkSegments(track,p){
   const warnings=[];
   for(let n=1;n<track.length;n++){
    const [x,y]=track[n-1],[u,v]=track[n],parts=Math.ceil(Math.hypot(u-x,v-y)/.08);
    let z=sample(x,y),max=0;
    for(let j=1;j<=parts;j++){
     const h=sample(x+(u-x)*j/parts,y+(v-y)*j/parts);
     max=Math.max(max,Math.atan(Math.abs(h-z)*parts/(1000*Math.hypot(u-x,v-y)))/rad);z=h;
    }
    if(max>p.slope+1e-6)warnings.push({waypoint:n,slope_deg:max});
   }
   return warnings;
  }
  async function detail(x,y){
   const set=new Set();around(set,x,y,15100);
   await Promise.all([...set].map(tile));refresh();
   const out=new Uint8Array(90000);
   for(let i=0;i<out.length;i++)out[i]=photo(x+100*(i%300-149.5),y-100*(Math.floor(i/300)-149.5),false);
   return out;
  }
  return {region:2,step,w,h,left,top,point,cell,shade,flags,slopes,rough,height,sample,detail,prepare,checkSegments,stats,digest,source,bytes:0,sectors:[atlas.image,atlas.terrain]};
 }
 async function fineHeight(x,y,unpack,request=url=>fetch(url,{signal:AbortSignal.timeout(30000)})){
  if(degrees([x,y])[0]<83)throw Error('The 10 m elevation product begins at 83° S.');
  const u=(x+216400)/10-.5,v=(216400-y)/10-.5,i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
  const cache=typeof caches==='undefined'?null:await caches.open('grp-nasa-polar-v1').catch(()=>null);
  const parts=new Map();
  async function elevation(a,b){
   const k=(b>>9)*85+(a>>9);
   if(!parts.has(k)){
    const url='/polar-data/dem/'+k+'/1';
    const hit=await cache?.match(url).catch(()=>null),r=hit||await request(url);
    if(!r.ok)throw Error('The NASA elevation archive is unavailable. Try again later.');
    const data=await r.arrayBuffer();
    if(+r.headers.get('X-Grid-Lengths')!==data.byteLength)throw Error('Elevation block length mismatch.');
    const heights=await unpack(data);parts.set(k,heights);
    if(!hit&&cache)await cache.put(url,new Response(data,{headers:r.headers})).catch(()=>{});
   }
   return parts.get(k)[(b&511)*512+(a&511)];
  }
  const h=(1-t)*((1-s)*await elevation(i,j)+s*await elevation(i+1,j))+t*((1-s)*await elevation(i,j+1)+s*await elevation(i+1,j+1));
  if(!Number.isFinite(h)||Math.abs(h)>12500)throw Error('Missing 10 m height at this location.');
  return h;
 }
 return {reader,open,valid,project,degrees,maxRadius,fineHeight};
})();
if(typeof module==='object')module.exports=AFSRegion;
