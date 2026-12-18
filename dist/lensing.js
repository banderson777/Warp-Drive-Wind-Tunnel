'use strict';
// Static, Euclidean, thin point lens with an optional opaque disk. Angles in mas.
const Lensing=(()=>{
  const c=299792458,GM=1.3271244e20,AU=149597870700,mas=648000000/Math.PI,pc=mas/1000;
  const presets={
    clear:['Unlensed sky',0,0,1],
    earth:['Earth',3.00349e-6,6371,50000],
    jupiter:['Jupiter',.00095459,71492,20000],
    sun:['Sun',1,695700,1000],
    star:['Solar twin',1,695700,5.5*pc],
    dwarf:['White dwarf · Stein 2051 B analogue',.68,8000,5.5*pc],
    neutron:['Neutron star',1.4,12,5.5*pc],
    black:['Stellar black hole · weak field',10,0,100*pc],
    galactic:['Sgr A* · weak field',4.1e6,0,8200*pc],
    custom:['Custom spherical lens',.5,0,5.5*pc]
  };
  function params(id){
    const [,mass,radius,distance]=presets[id];
    return {id,mass,radius,distance};
  }
  function solve(p,source,beta){
    const {mass,radius,distance}=p;
    const dl=distance*AU,ds=source*pc*AU;
    if(![mass,radius,distance,source,beta].every(Number.isFinite)||mass<0||radius<0||!(dl>radius*1000&&dl<ds))
      throw Error('Place the observer outside the lens and the source beyond it. Check masses, radii and distances.');
    const rg=GM*mass/c**2;
    const E=mas*Math.sqrt(4*rg*(1-dl/ds)/dl),opaque=radius*1000/dl*mas;
    // Exclude strong-field rays, never infer a shadow from a weak-field mapping.
    const cutoff=Math.max(opaque,100*rg/dl*mas);
    const a=Math.abs(beta),root=Math.hypot(a,2*E);
    const major=(a+root)/2,minor=major?-(E*E)/major:0;
    const positions=E?[major,minor].map(t=>beta<0?-t:t):[beta];
    const u=E?a/E:Infinity;
    const mag=!E?1:!a?Infinity:(u*u+2)/(u*Math.hypot(u,2));
    const delay=E?4*rg/c*(u*Math.hypot(u,2)/2+2*Math.asinh(u/2)):0;
    const images=positions.map((angle,i)=>({angle,visible:Math.abs(angle)>=cutoff,
      flux:E?(mag+(i?-1:1))/2:1}));
    const limb=radius?4*rg/(radius*1000)*mas:null;
    return {...p,source,beta,E,opaque,cutoff,images,mag,delay,limb,rg,dl,ds};
  }
  function map(m,x,y){
    const r2=x*x+y*y;
    if(r2<m.cutoff**2||(!r2&&m.E))return null;
    const scale=m.E?1-m.E*m.E/r2:1;
    return [x*scale,y*scale];
  }
  // Source disk, sampled azimuthally. Coordinates are angular offsets on the sky.
  function bundle(m,size){
    const paths=[];
    for(let i=0;i<=32;i++){
      const a=i*Math.PI/16;
      const x=m.beta+(i?size*Math.cos(a):0),y=i?size*Math.sin(a):0;
      const b=Math.hypot(x,y),ux=b?x/b:1,uy=b?y/b:0;
      const plus=(b+Math.hypot(b,2*m.E))/2;
      for(const theta of m.E?[plus,-(m.E**2)/plus]:[b]){
        if(Math.abs(theta)<m.cutoff)continue;
        paths.push({source:[x,y],image:[theta*ux,theta*uy],secondary:theta<0,center:i===0});
      }
    }
    return paths;
  }
  return {params,presets,solve,map,bundle,pc,mas,AU};
})();
if(typeof module==='object')module.exports=Lensing;
