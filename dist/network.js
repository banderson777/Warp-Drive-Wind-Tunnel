'use strict';
const GWNetwork=(()=>{
  const node=typeof module==='object',M=node?require('./matched.js'):Matched;
  const data=node?require('./filter-data.js'):FilterData,G=node?require('./strain.js'):Strain;
  // LALDetectors.h vertex positions (m) and arm directions in the Earth-fixed frame.
  const sites={
    H1:{r:[-2161414.92636,-3834695.17889,4600350.22664],x:[-.22389266154,.79983062746,.55690487831],y:[-.91397818574,.02609403989,-.40492342125]},
    L1:{r:[-74276.0447238,-5496283.71971,3224257.01744],x:[-.95457412153,-.14158077340,-.26218911324],y:[.29774156894,-.48791033647,-.82054461286]},
    V1:{r:[4546374.099,842989.697626,4378576.96241],x:[-.70045821479,.20848948619,.68256166277],y:[-.05379255368,-.96908180549,.24080451708]}
  };
  const pairs={
    hl:['GW170814','H1','L1'],hlv:['GW170814','H1','L1','V1'],
    hv:['GW170814','H1','V1'],lv:['GW170814','L1','V1'],first:['GW150914','H1','L1']
  };
  const networks=Object.fromEntries(Object.entries(pairs).map(([k,[event,...ids]])=>[k,event+' · '+ids.join(' / ')]));
  const revision='network-v1',rad=Math.PI/180,rate=4096,half=40,step=5;
  const inputs={reference:'Event recording',noise:'Off-source noise',inject:'Coherent injection'};
  const models={circular:'Circular · both signs',plus:'Linear · plus',cross:'Linear · cross'};
  const panel=network=>({network,input:'reference',family:'nr',index:2,model:'circular',strength:14});
  const defaults=()=>({revision,panels:[panel('hl'),panel('hlv')],ra:60,dec:-35,threshold:6,trials:8,
    spatial:false,yaw:60,pitch:-25,probe:null,run:false});
  const num=(v,a,b)=>Number.isInteger(v)&&v>=a&&v<=b;
  const key=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
  function validate(s){
    if(s?.revision!==revision||!Array.isArray(s.panels)||s.panels.length!==2||
       !num(s.ra,0,359)||!num(s.dec,-89,89)||!num(s.threshold,3,15)||![8,16,32].includes(s.trials)||
       typeof s.spatial!=='boolean'||typeof s.run!=='boolean'||!Number.isFinite(s.yaw)||Math.abs(s.yaw)>360||
       !Number.isFinite(s.pitch)||Math.abs(s.pitch)>90||(s.probe!==null&&!num(s.probe,0,grid.length-1)))
      throw Error('Invalid network comparison');
    for(const p of s.panels)if(!key(pairs,p?.network)||!key(inputs,p.input)||!key(M.names,p.family)||
        !num(p.index,0,8)||!key(models,p.model)||!num(p.strength,0,30))throw Error('Invalid detector network');
  }
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cos=Math.cos,sin=Math.sin;
  function gmst(gps,leaps){
    const d=2444244.5+(gps-leaps)/86400-2451545,t=d/36525;
    return ((280.46061837+360.98564736629*d+.000387933*t*t-t**3/38710000)%360+360)%360;
  }
  const vector=(ra,dec)=>[cos(dec*rad)*cos(ra*rad),cos(dec*rad)*sin(ra*rad),sin(dec*rad)];
  const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(vector(a.ra,a.dec),vector(b.ra,b.dec)))))/rad;
  function geometry(site,ra,dec,theta){
    const a=(ra-theta)*rad,b=dec*rad,n=vector(ra-theta,dec);
    const east=[-sin(a),cos(a),0],north=[-sin(b)*cos(a),-sin(b)*sin(a),cos(b)];
    const xe=dot(site.x,east),xn=dot(site.x,north),ye=dot(site.y,east),yn=dot(site.y,north);
    return {plus:(xe*xe-xn*xn-ye*ye+yn*yn)/2,cross:xe*xn-ye*yn,delay:-dot(site.r,n)/299792458};
  }
  const grid=[];
  for(let dec=-90;dec<=90;dec+=step)for(let ra=0;ra<360;ra+=Math.abs(dec)===90?360:step)grid.push({ra,dec});
  function cell(ra,dec){
    const j=Math.round((dec+90)/step);
    if(j<=0)return 0;if(j>=36)return grid.length-1;
    return 1+(j-1)*72+((Math.round(ra/step)%72)+72)%72;
  }
  function detector(event,id,p){
    const record=data.sets[event+'-'+id],asd=M.decode(record.asd);
    const h=M.whiten(M.template(p.family,p.index),asd);
    const norm=Math.sqrt(2*h.reduce((s,x)=>s+x*x,0)),unit=h.map(x=>x/norm);
    const series=name=>M.complexSeries(M.whiten(M.decode(record[name]),asd),unit,4);
    return {id,norm,unit,reference:series('reference'),noise:series('noise'),auto:M.complexSeries(unit,unit,4)};
  }
  function response(ctx,sky,theta,full=false){
    const rows=(full?ctx.all:ctx.dets).map(det=>{
      const g=geometry(sites[det.id],sky.ra,sky.dec,theta);
      return {...g,id:det.id,ticks:Math.round(g.delay*rate),
        re:det.norm*(ctx.p.model==='cross'?g.cross:g.plus),
        im:ctx.p.model==='circular'?det.norm*g.cross:0};
    });
    const norm=Math.sqrt(rows.reduce((s,r)=>s+r.re*r.re+r.im*r.im,0));
    if(!(norm>0))throw Error('Blind network direction');
    for(const r of rows){r.re/=norm;r.im/=norm;}
    return rows;
  }
  function prepare(p){
    const [event,...ids]=pairs[p.network];
    const all=(event==='GW150914'?['H1','L1']:['H1','L1','V1']).map(id=>detector(event,id,p));
    const source=G.sets[event+'-H1'],gps=source.start+source.center/4096;
    const leaps=event==='GW150914'?17:18;
    const ctx={event,p,ids,all,dets:ids.map(id=>all.find(d=>d.id===id)),gps,leaps};
    ctx.theta=gmst(gps,leaps);ctx.offTheta=gmst(gps-8,leaps);
    const make=theta=>grid.map(g=>response(ctx,g,theta));
    ctx.off=make(ctx.offTheta);ctx.sky=make(ctx.theta);
    return ctx;
  }
  // Complex matched-filter response to a common wave in all available instruments.
  // The target SNR is defined before any detector is dropped for a subset comparison.
  function signal(ctx,sky,phase=0,hand=1){
    const rows=response(ctx,sky,ctx.offTheta,true);
    let power=0;
    const traces=ctx.dets.map(det=>{
      const r=rows.find(q=>q.id===det.id);
      const re=r.re*cos(phase)-hand*r.im*sin(phase),im=r.re*sin(phase)+hand*r.im*cos(phase);
      power+=re*re+im*im;
      const a=det.auto,z=new Float64Array(a.length);
      for(let k=0;k<a.length;k+=2){
        const j=(k-2*r.ticks+a.length)%a.length;
        z[k]=a[j]*re-a[j+1]*im;z[k+1]=a[j]*im+a[j+1]*re;
      }
      return z;
    });
    return {traces,scale:Math.sqrt(power)};
  }
  // Build only the central series used in the scan, with guards for geometric delays.
  const guard=256;
  function streams(ctx,reference,offsets,add,strength=0){
    return ctx.dets.map((det,i)=>{
      const a=reference?det.reference:det.noise,x=add?.traces[i],out=new Float64Array(4*guard+2);
      const offset=4*(offsets?.[i]||0);
      for(let t=-guard;t<=guard;t++){
        const j=2*((t+offset+8192)%8192),k=2*((t+8192)%8192),l=2*(t+guard);
        out[l]=a[j]+(x?strength*x[k]:0);out[l+1]=a[j+1]+(x?strength*x[k+1]:0);
      }
      return out;
    });
  }
  function scan(ctx,z,sky,keep=false){
    const circular=ctx.p.model==='circular',a=z[0],b=z[1],c=z[2];
    let best=-1,cellId=0,sample=0,hand=1;
    const scores=keep?[]:null;
    for(let idx=0;idx<sky.length;idx++){
      const w=sky[idx],u=w[0],v=w[1],q=w[2];
      let local=-1,at=0,sign=1;
      for(let t=-half;t<=half;t++){
        const base=2*(guard+4*t),i=base+2*u.ticks,j=base+2*v.ticks;
        let xr=a[i]*u.re+b[j]*v.re,xi=a[i+1]*u.re+b[j+1]*v.re;
        let yr=a[i]*u.im+b[j]*v.im,yi=a[i+1]*u.im+b[j+1]*v.im;
        if(c){
          const k=base+2*q.ticks;
          xr+=c[k]*q.re;xi+=c[k+1]*q.re;yr+=c[k]*q.im;yi+=c[k+1]*q.im;
        }
        const plus=(xr+yi)**2+(xi-yr)**2,minus=circular?(xr-yi)**2+(xi+yr)**2:0;
        const power=Math.max(plus,minus);
        if(power>local){local=power;at=t;sign=plus>=minus?1:-1;}
      }
      if(keep)scores.push(Math.sqrt(local));
      if(local>best){best=local;cellId=idx;sample=at;hand=sign;}
    }
    const peak={...grid[cellId],cellId,sample,hand,rho:Math.sqrt(best)};
    if(!keep)return peak;
    let total=0;
    const detectors=sky[cellId].map((w,i)=>{
      const j=2*(guard+4*sample+w.ticks),re=z[i][j],im=z[i][j+1],rho=Math.hypot(re,im);
      total+=rho*rho;
      return {id:w.id,delayMs:1000*w.delay,delayTicks:w.ticks,plus:w.plus,cross:w.cross,
        rho,re,im,weightRe:w.re,weightIm:hand*w.im};
    });
    return {peak,scores,detectors,residual:Math.sqrt(Math.max(0,total-best)),quadrature:Math.sqrt(total)};
  }
  function solve(ctx,state){
    const p=ctx.p,reference=p.input==='reference',inject=p.input==='inject';
    const add=inject?signal(ctx,state):null;
    const z=streams(ctx,reference,null,add,p.strength);
    const result=scan(ctx,z,reference?ctx.sky:ctx.off,true);
    return {...result,origin:reference?ctx.gps:(ctx.noiseGPS??ctx.gps-8),expected:inject?p.strength*add.scale:null,
      error:inject&&p.strength>0?angle(result.peak,state):null};
  }
  // Re-pair eight off-source centers by at least twice the longest light travel time.
  function offsets(i){
    const j=i%8,k=Math.floor(i/8);
    return [j,(j+k+2)%8,(j+[4,5,6,2][k])%8].map(v=>40*v-140);
  }
  function slidesFor(ctx){
    const slides=[];
    for(let i=0;i<32;i++){
      const shifts=offsets(i).slice(0,ctx.ids.length);
      const peak=scan(ctx,streams(ctx,false,shifts),ctx.off);
      slides.push({shifts,peak});
    }
    return slides;
  }
  function background(slides,result){
    const exceed=slides.filter(x=>x.peak.rho>=result.peak.rho).length;
    return {slides,exceed,rank:(1+exceed)/(1+slides.length)};
  }
  const levels=[0,4,6,8,10,14,20];
  function* campaign(ctx,state,windowAt){
    const rows=[];
    for(let i=0;i<state.trials;i++){
      const sky={ra:(17+137.507764*i)%360,dec:Math.asin(1-2*(i+.5)/state.trials)/rad};
      const phase=2*Math.PI*(i*7%17)/17,hand=ctx.p.model==='circular'&&i%2?-1:1;
      const active=windowAt?windowAt(ctx,i,state.trials):ctx;
      const add=signal(active,sky,phase,hand),offset=windowAt?0:offsets(i)[0];
      for(const target of levels){
        const peak=scan(active,streams(active,false,ctx.ids.map(()=>offset),add,target),active.off);
        const error=target?angle(peak,sky):null;
        const above=peak.rho>=state.threshold;
        rows.push({trial:i+1,offset,noiseGPS:active.noiseGPS??ctx.gps-8+offset/1024,target,expected:target*add.scale,...sky,phase,hand,peak,error,above,
          recovered:target>0&&above&&Math.abs(peak.sample)<=5,localized:target>0&&above&&Math.abs(peak.sample)<=5&&error<=20});
      }
      yield i+1;
    }
    const counts=levels.map(target=>{
      const subset=rows.filter(r=>r.target===target);
      return {target,above:subset.filter(r=>r.above).length,recovered:subset.filter(r=>r.recovered).length,
        localized:subset.filter(r=>r.localized).length};
    });
    return {rows,counts};
  }
  return {networks,models,inputs,defaults,validate,sites,gmst,geometry,angle,grid,cell,prepare,response,
    signal,streams,scan,solve,slidesFor,background,levels,campaign,rate,half};
})();
if(typeof module==='object')module.exports=GWNetwork;
