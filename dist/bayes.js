'use strict';
const NoiseFiles=Object.create(null);
const Bayes=(()=>{
  const node=typeof module==='object',N=node?require('./network.js'):GWNetwork,M=node?require('./matched.js'):Matched;
  const rad=Math.PI/180,width=288,height=144,step=360/width;
  const grid=Array.from({length:width*height},(_,i)=>{
    const dec=-90+(Math.floor(i/width)+.5)*step,ra=(i%width+.5)*step;
    const area=step/rad*(Math.sin((dec+step/2)*rad)-Math.sin((dec-step/2)*rad));
    return {ra,dec,area};
  });
  const cell=(ra,dec)=>Math.max(0,Math.min(height-1,Math.floor((dec+90)/step)))*width+
    Math.floor(((ra%360+360)%360)/step);
  const defaults=()=>({layers:['posterior','posterior'],sigma:[8,8],windows:[0,0],long:false,calibrate:false,zoom:1,probe:null});
  function validate(o){
    const pair=(v,p)=>Array.isArray(v)&&v.length===2&&v.every(p);
    if(!pair(o?.layers,x=>['score','posterior'].includes(x))||!pair(o.sigma,x=>[3,8,20].includes(x))||
       ![1,2,4].includes(o.zoom)||(o.probe!==null&&(!Number.isInteger(o.probe)||o.probe<0||o.probe>=grid.length))||
       !pair(o.windows,x=>Number.isInteger(x)&&x>=0&&x<=128)||typeof o.long!=='boolean'||typeof o.calibrate!=='boolean')
      throw Error('Invalid localization settings');
  }
  // The two fitted signal quadratures have independent N(0,sigma^2) priors
  // in unit network SNR coordinates. Integrate them analytically, then average
  // over all geocenter samples and (for circular polarization) both signs.
  // Interpolate the band-limited complex filters onto eight substeps per delay
  // tick. Six-point Lagrange weights are shared across all sky directions.
  const sub=8;
  function refine(a){
    const n=a.length/2,b=new Float64Array(2*((n-1)*sub+1));
    for(let part=0;part<sub;part++)for(let k=-2;k<=3;k++){
      let w=1;
      for(let j=-2;j<=3;j++)if(j!==k)w*=(part/sub-j)/(k-j);
      for(let i=2;i<n-3;i++){
        const dst=2*(i*sub+part);
        b[dst]+=w*a[2*(i+k)];b[dst+1]+=w*a[2*(i+k)+1];
      }
    }
    return b;
  }
  const extent=N.half*4;
  function logWeight(z,w,circular,sigma){
    const variance=sigma*sigma,k=.5*variance/(1+variance);
    const [a,b,c]=z,[u,v,q]=w;
    const center=a.length/2-1;
    const offset=r=>center+2*Math.round(r.delay*N.rate*sub);
    const ia=offset(u),ib=offset(v),ic=c?offset(q):0;
    let best=-Infinity,sum=0;
    for(let t=-extent;t<=extent;t++){
      const i=ia+2*sub*t,j=ib+2*sub*t;
      let xr=a[i]*u.re+b[j]*v.re,xi=a[i+1]*u.re+b[j+1]*v.re;
      let yr=a[i]*u.im+b[j]*v.im,yi=a[i+1]*u.im+b[j+1]*v.im;
      if(c){
        const l=ic+2*sub*t;
        xr+=c[l]*q.re;xi+=c[l+1]*q.re;yr+=c[l]*q.im;yi+=c[l+1]*q.im;
      }
      const plus=k*((xr+yi)**2+(xi-yr)**2),minus=circular?k*((xr-yi)**2+(xi+yr)**2):-Infinity;
      const top=Math.max(plus,minus);
      if(top>best){sum*=Math.exp(best-top);best=top;}
      sum+=Math.exp(plus-best);
      if(circular)sum+=Math.exp(minus-best);
    }
    return best+Math.log(sum/((2*extent+1)*(circular?2:1)))-Math.log1p(variance);
  }
  function normalize(logs){
    const peak=Math.max(...logs),weight=logs.map(x=>Math.exp(x-peak));
    const total=weight.reduce((s,w,i)=>s+w*grid[i].area,0);
    const density=weight.map(w=>w/total),mass=density.map((d,i)=>d*grid[i].area);
    const order=grid.map((_,i)=>i).sort((a,b)=>density[b]-density[a]);
    // Include entire equal-density ties so a flat posterior has no arbitrary hot spot.
    function credible(target){
      let area=0,probability=0,cutoff=Infinity,cells=0;
      for(const i of order){
        if(probability>=target&&density[i]<cutoff)break;
        cutoff=density[i];area+=grid[i].area;probability+=mass[i];cells++;
      }
      return {target,area,probability,cutoff,cells};
    }
    return {density,mass,map:{...grid[order[0]],index:order[0],density:density[order[0]]},
      r50:credible(.5),r90:credible(.9)};
  }
  function posterior(ctx,state,sigma){
    const p=ctx.p,ref=p.input==='reference',inject=p.input==='inject';
    const z=N.streams(ctx,ref,null,inject?N.signal(ctx,state):null,p.strength).map(refine);
    const logs=grid.map(q=>logWeight(z,N.response(ctx,q,ref?ctx.theta:ctx.offTheta),p.model==='circular',sigma));
    const r=normalize(logs);
    if(inject&&p.strength){
      const i=cell(state.ra,state.dec);
      r.truth={error:N.angle(state,r.map),in50:r.density[i]>=r.r50.cutoff,in90:r.density[i]>=r.r90.cutoff};
    }
    return r;
  }
  function archive(event,id){
    const key=event+'-'+id;
    const file=node?require('./noise/'+key+'.js'):NoiseFiles[key];
    if(!file)throw Error('Missing background file for '+key);
    return file;
  }
  function spectrum(file,i){
    const n=1462;
    // Each record spans 2924 bytes. Decode the complete stream once, since
    // a record boundary need not be a base64 boundary.
    if(!file.bytes){
      file.bytes=new DataView(Uint8Array.from(atob(file.values),c=>c.charCodeAt(0)).buffer);
      file.step=M.decode(file.scales);
    }
    if(!Number.isInteger(i)||i<0||i>=128||file.bytes.byteLength!==128*n*2)throw Error('Invalid noise window');
    return Float64Array.from({length:n},(_,j)=>file.bytes.getInt16(2*(i*n+j),true)*file.step[i]);
  }
  function windowAt(ctx,index){
    const gps=archive(ctx.event,ctx.ids[0]).gps[index];
    const dets=ctx.dets.map(det=>{
      const file=archive(ctx.event,det.id);
      if(file.gps[index]!==gps)throw Error('Unaligned background recordings');
      return {...det,noise:M.complexSeries(spectrum(file,index),det.unit,4)};
    });
    const offTheta=N.gmst(gps,ctx.leaps);
    const active={...ctx,dets,noiseGPS:gps,offTheta};
    active.off=N.grid.map(q=>N.response(active,q,offTheta));
    return active;
  }
  const campaignWindow=(ctx,i,count)=>windowAt(ctx,Math.floor((i+.5)*128/count));
  // Each trial uses a distinct simultaneous interval. Preserve the same template,
  // polarization search, geocenter-time trials and sky grid as the foreground.
  function* calibration(ctx){
    for(let i=0;i<128;i++){
      const c=windowAt(ctx,i);
      const peak=N.scan(c,N.streams(c,false),c.off);
      yield {window:i+1,gps:c.noiseGPS,peak};
    }
  }
  function estimate(rows,rho,exclude=0){
    const trials=rows.filter(q=>q.window!==exclude),n=trials.length;
    if(!n)throw Error('No background trials');
    const exceed=trials.filter(q=>q.peak.rho>=rho).length,raw=exceed/n;
    const z=1.95996398454,d=1+z*z/n,center=(raw+z*z/(2*n))/d;
    const half=z*Math.sqrt(raw*(1-raw)/n+z*z/(4*n*n))/d;
    const seconds=n*(2*N.half+1)/M.fs;
    return {trials,n,exceed,rank:(exceed+1)/(n+1),raw,seconds,sourceSeconds:n*2,
      interval:[Math.max(0,center-half),Math.min(1,center+half)],floor:1/(n+1)};
  }
  function sources(ctx){
    return ctx.ids.map(id=>{
      const {url,md5,start,masks}=archive(ctx.event,id);
      return {id,url,md5,start,masks};
    });
  }
  return {defaults,validate,width,height,grid,step,cell,normalize,refine,logWeight,posterior,
    archive,spectrum,windowAt,campaignWindow,calibration,estimate,sources};
})();
if(typeof module==='object')module.exports=Bayes;
