'use strict';
// Generate a planning pyramid without altering the lossless 1 m tiles.
const fs=require('node:fs'),z=require('node:zlib'),crypto=require('node:crypto');
const dir=process.argv[2],atlas=JSON.parse(fs.readFileSync(process.argv[3]||'dist/corridor-atlas.json'));
const raster=new Map();
function read(x,y){
 const k=x+','+y;
 if(!atlas.images[k])return null;
 if(!raster.has(k))raster.set(k,z.inflateSync(fs.readFileSync(dir+'/'+atlas.images[k].id)));
 return raster.get(k);
}
atlas.preview={};
for(const key of Object.keys(atlas.images)){
 const [x,y]=key.split(',').map(Number),w=1952,p=Buffer.alloc(w*w),n=192**2,out=Buffer.alloc(n*2);
 for(const k of raster.keys()){
  const [a,b]=k.split(',').map(Number);
  if(Math.max(Math.abs(x-a),Math.abs(y-b))>1)raster.delete(k);
 }
 // 16 m of neighbouring data prevents a false edge along each internal seam.
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const t=read(x+i,y-j);
  if(!t)continue;
  for(let row=0;row<1920;row++){
   const v=row+16+j*1920,u=16+i*1920;
   if(v>=0&&v<w)t.copy(p,v*w+Math.max(0,u),row*1920+Math.max(0,-u),row*1920+Math.min(1920,w-u));
  }
 }
 const hist=new Uint32Array(256);
 for(const a of p)hist[a]++;
 function quantile(q){
  let t=(p.length-hist[0]-hist[1])*q;
  for(let i=2;i<256;i++)if((t-=hist[i])<=0)return i;
  return 255;
 }
 const dark=quantile(.12),bright=Math.max(quantile(.985),dark+35),seen=Buffer.alloc(w*w);
 for(let r=0;r<192;r++)for(let c=0;c<192;c++){
  const k=r*192+c;
  let v=0;
  for(let j=r*10+16;j<r*10+26;j++)for(let i=c*10+16;i<c*10+26;i++){
   const a=p[j*w+i];v+=a;if(a<2)out[n+k]=1;
  }
  out[k]=Math.round(v/100);
 }
 for(let i=0;i<p.length;i++){
  if(seen[i]||p[i]<bright)continue;
  const group=[i];seen[i]=1;
  let a=0,b=0;
  for(const k of group){
   a+=k%w;b+=Math.floor(k/w);
   for(const j of [k-1,k+1,k-w,k+w])if(p[j]>=bright&&!seen[j]&&Math.abs(k%w-j%w)<=1){seen[j]=1;group.push(j);}
  }
  if(group.length<4||group.length>28)continue;
  a=Math.round(a/group.length);b=Math.round(b/group.length);
  if(a<6||b<6||a>=w-6||b>=w-6||group.some(k=>Math.hypot(k%w-a,Math.floor(k/w)-b)>4))continue;
  let shade=0;
  for(let h=-4;h<=4;h++)for(let g=-4;g<=4;g++){
   const t=p[(b+h)*w+a+g];if(t>=2&&t<=dark)shade++;
  }
  if(shade<9)continue;
  const c=Math.floor((a-16)/10),r=Math.floor((b-16)/10);
  for(let u=c-1;u<=c+1;u++)for(let v=r-1;v<=r+1;v++){
   if(u<0||v<0||u>=192||v>=192)continue;
   if(Math.hypot(Math.max(0,Math.abs(u*10+20.5-a)-5),Math.max(0,Math.abs(v*10+20.5-b)-5))<=5)out[n+v*192+u]|=2;
  }
 }
 const b=z.deflateSync(out),id=crypto.createHash('sha256').update(b).digest('hex');
 fs.writeFileSync(dir+'/'+id,b);
 atlas.preview[key]={id,size:b.length};
}
fs.writeFileSync(process.argv[3]||'dist/corridor-atlas.json',JSON.stringify(atlas)+'\n');
console.log('Indexed',Object.keys(atlas.preview).length);
