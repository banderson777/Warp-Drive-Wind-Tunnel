'use strict';
const assert=require('node:assert/strict'),A=require('../dist/astronomy.browser.min'),S=require('../dist/afs-spice');
const c=299792.458,epoch=Date.UTC(1950,0,1);
const sites={14:[-2353.621,-4641.341,3677.052],15:[-2353.539,-4641.649,3676.67],
 24:[-2354.907,-4646.84,3669.242],25:[-2355.022,-4646.953,3669.041],26:[-2354.891,-4647.166,3668.872],
 27:[-2349.915,-4656.756,3660.096],34:[-4461.147,2682.439,-3674.393],
 43:[-4460.895,2682.362,-3674.748],45:[-4460.936,2682.766,-3674.381],
 54:[4849.434,-360.724,4114.619],55:[4849.525,-360.606,4114.495],
 63:[4849.093,-360.18,4115.109],65:[4849.34,-360.428,4114.751]};
// DE440s type 2 Chebyshev positions and analytic velocity, geocentric Moon.
function ephemeris(b){
 assert.equal(b.toString('ascii',0,8),'DAF/SPK ');
 assert.equal(b.toString('ascii',88,96),'LTL-IEEE');
 const int=i=>b.readInt32LE(i),real=i=>b.readDoubleLE(i),p=(int(76)-1)*1024;
 function segment(target){
  for(let j=0;j<Math.min(25,real(p+16));j++){
   const i=p+24+j*40;
   if(int(i+16)!==target)continue;
   assert(int(i+20)===3&&int(i+24)===1&&int(i+28)===2);
   const start=(int(i+32)-1)*8,end=int(i+36)*8,dt=real(end-24),size=real(end-16),n=(size-2)/3;
   return t=>{
    const k=Math.floor((t-real(end-32))/dt),at=start+8*k*size;
    assert(k>=0&&k<real(end-8));
    const h=real(at+8),x=(t-real(at))/h,out=[0,0,0,0,0,0];
    let a=1,d=0,prev=0,dp=0;
    for(let l=0;l<n;l++){
     for(let u=0;u<3;u++){
      const coef=real(at+16+8*(u*n+l));
      out[u]+=a*coef;out[u+3]+=d*coef/h;
     }
     const f=l?2:1;
     [prev,a,dp,d]=[a,f*x*a-prev,d,f*(a+x*d)-dp];
    }
    return out;
   };
  }
  throw Error('DE440s segment absent');
 }
 const moon=segment(301),earth=segment(399);
 return t=>{const e=earth(t);return moon(t).map((x,i)=>x-e[i]);};
}
function geometry(ms,id,moon){
 const time=A.MakeTime(new Date(ms)),rot=A.Rotation_EQD_EQJ(time),theta=A.SiderealTime(time)*Math.PI/12;
 const [x,y,z]=sites[id],u=x*Math.cos(theta)-y*Math.sin(theta),v=x*Math.sin(theta)+y*Math.cos(theta),w=7.292115e-5;
 const r=A.RotateVector(rot,new A.Vector(u,v,z,time)),s=A.RotateVector(rot,new A.Vector(-w*v,w*u,0,time));
 const g=[r.x,r.y,r.z,s.x,s.y,s.z],t=S.et(ms),m=moon(t);
 const lt=Math.hypot(g[0]-m[0],g[1]-m[1],g[2]-m[2])/c;
 // At bounce time use the station interpolated between transmit and receive.
 for(let k=0;k<3;k++){
  g[k]-=lt*g[k+3];
  g[k+3]+=lt*w*w*(k===0?u:k===1?v:0);
 }
 const mb=moon(t-lt);
 return {t:t-lt,lt,g:g.map((v,k)=>v-mb[k])};
}
function odf(b,who,visit){
 assert(b.length%36===0&&b.readInt32BE(0)===101&&b.readInt32BE(144)===109);
 const i=j=>b.readInt32BE(j),u=j=>b.readUInt32BE(j),decimal=j=>i(j)+i(j+4)*1e-9;
 const ramps=new Map();
 let j=180;
 while(j<b.length&&u(j+16)>>>29===2)j+=36;
 const end=j;
 while(j<b.length&&i(j)===2030){
  const id=i(j+4),list=[];ramps.set(id,list);j+=36;
  while(j<b.length&&u(j)>1e9&&i(j)>0){
   assert.equal(u(j+16)&1023,id);
   list.push({start:decimal(j),end:decimal(j+28),rate:decimal(j+8),f:(u(j+16)>>>10)*1e9+decimal(j+20)});
   j+=36;
  }
 }
 let total=0,sampled=0;
 for(j=180;j<end;j+=36){
  const a=u(j+16),id=a>>>22&127;
  if((a>>>7&63)!==12)continue;
  total++;
  const v=u(j+20);
  if((a&1)||id!==(a>>>15&127)||(a>>>3&15)!==5||!(v&16384)||
   (u(j+28)&4095)*1024+(u(j+32)>>>22)!==100)continue;
  assert.equal(v>>>15&1023,who==='a'?177:181);
  const t=u(j)+(u(j+4)>>>22)/1000;
  if(Math.floor(t)%60!==30)continue;
  const ref=((v%16384)*2**32+u(j+24))*.001,obs=decimal(j+8);
  const list=ramps.get(id)||[];
  visit({ms:epoch+t*1000,id,ref,obs,rate(lt){
   const tx=t-2*lt,r=list.find(q=>q.start<=tx-.5&&q.end>=tx+.5);
   if(!r)return NaN;
   const f=r.f+r.rate*(tx-r.start);
   return (ref-obs*221/240-f)*c*500/f;
  }});
  sampled++;
 }
 return {total,sampled};
}
module.exports={odf,geometry,ephemeris};
