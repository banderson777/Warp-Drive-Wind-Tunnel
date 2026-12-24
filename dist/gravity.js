'use strict';
const Gravity=(()=>{
  const data=typeof module==='object'?require('./gravity-data.js'):GravityData;
  const {models,slr,revision}=data,rad=Math.PI/180;
  // GM in km³/s², distances in km, period of the displayed cycle in Earth days.
  const sun=132712440041, saturn=37931207;
  const forcing={
    moon:{parent:'Earth',gm:398600.44,a:384400,e:.0549,days:27.55,k2:.02416,spin:1},
    titan:{parent:'Saturn',gm:saturn,a:1221870,e:.0288,days:15.945,k2:.616,spin:1},
    enceladus:{parent:'Saturn',gm:saturn,a:238040,e:.0047,days:1.3702,k2:.01,spin:1},
    mercury:{parent:'Sun',gm:sun,a:57909050,e:.20563,days:87.969,k2:.53,spin:1.5},
    mars:{parent:'Sun',gm:sun,a:227939200,e:0,days:1.02749/2,k2:.17,spin:.5},
    venus:{parent:'Sun',gm:sun,a:108208000,e:0,days:116.75/2,k2:.295,spin:-.5}
  };
  function tide(id,fraction){
    const b=models[id],p=forcing[id],M=fraction*2*Math.PI;
    let E=M;
    for(let i=0;i<7;i++)E-=(E-p.e*Math.sin(E)-M)/(1-p.e*Math.cos(E));
    const d=p.a*(1-p.e*Math.cos(E));
    const angle=p.e?Math.atan2(Math.sqrt(1-p.e*p.e)*Math.sin(E),Math.cos(E)-p.e)-p.spin*M:p.spin*M;
    const K=p.k2*p.gm/b.gm*(b.R/d)**3;
    // Expand P2(cos(latitude) cos(longitude-angle)) in the 4π basis.
    return [-K/(2*Math.sqrt(5)),0,0,0,1.5*K*Math.cos(2*angle)/Math.sqrt(15),1.5*K*Math.sin(2*angle)/Math.sqrt(15)];
  }
  const histories={};
  function history(id){
    if(histories[id])return histories[id];
    const earth=id==='earth';
    const rows=earth?slr.epochs:Array.from({length:120},(_,i)=>({day:i*forcing[id].days/120,coeff:tide(id,i/120)}));
    const mean=rows[0].coeff.map((_,k)=>rows.reduce((a,r)=>a+r.coeff[k],0)/rows.length);
    const frames=rows.map(row=>({...row,coeff:row.coeff.map((v,i)=>v-mean[i])}));
    return histories[id]=frames;
  }
  function validate(s){
    if(s?.revision!==revision||typeof s.body!=='string'||!Object.hasOwn(models,s.body)||
      !['regional','full','time'].includes(s.layer)||!['globe','map'].includes(s.view)||
      !['probe','global'].includes(s.trace))throw Error('Unknown gravity model.');
    const body=models[s.body];
    for(const [k,lo,hi] of [['height',0,500],['lat',-90,90],['lon',-180,180],['yaw',-180,180],['pitch',-85,85],
      ['frame',0,history(s.body).length-1],['gain',0,100],['degree',3,body.L]]){
      if(!Number.isInteger(s[k])||s[k]<lo||s[k]>hi)throw Error('Invalid gravity setting · '+k);
    }
  }
  function defaults(id='moon'){
    return {revision,body:id,height:25,lat:id==='moon'?17:15,lon:id==='moon'?59:0,yaw:id==='moon'?20:0,pitch:10,
      frame:0,layer:models[id].L>5?'regional':'full',degree:models[id].L,gain:60,view:'globe',trace:'probe'};
  }
  // Fully normalized Legendre functions, no Condon–Shortley phase.
  function legendre(L,lat){
    const x=Math.sin(lat*rad),y=Math.cos(lat*rad),p=new Float64Array((L+1)*(L+2)/2);
    p[0]=1;
    for(let n=1;n<=L;n++){
      const i=n*(n+1)/2;
      p[i+n]=(n===1?Math.sqrt(3):Math.sqrt((2*n+1)/(2*n)))*y*p[i-1];
      p[i+n-1]=Math.sqrt(2*n+1)*x*p[i-1];
      for(let m=0;m<=n-2;m++){
        const a=Math.sqrt((4*n*n-1)/(n*n-m*m));
        const b=Math.sqrt((2*n+1)*((n-1)**2-m*m)/((2*n-3)*(n*n-m*m)));
        p[i+m]=a*x*p[i-n+m]-b*p[i-2*n+1+m];
      }
    }
    return p;
  }
  function field(s,layer=s.layer,frame=s.frame){
    const b=models[s.body],time=layer==='time';
    const L=time?(s.body==='earth'?5:2):s.degree;
    const first=layer==='regional'?3:2,r=b.R+s.height;
    return {L,first,r,R:b.R,gm:b.gm,coeff:time?history(s.body)[frame].coeff:b.coeff};
  }
  function trig(L,lon){
    const t=new Float64Array(2*L+2);
    for(let m=0;m<=L;m++){t[2*m]=Math.cos(lon*m*rad);t[2*m+1]=Math.sin(lon*m*rad);}
    return t;
  }
  // Sum each degree once for a fixed direction. Reuse for all radii in the well.
  function spectrum(f,p,lon){
    const a=new Float64Array(f.L+1),t=trig(f.L,lon);
    for(let n=f.first;n<=f.L;n++){
      let i=n*(n+1)/2;
      for(let m=0;m<=n;m++,i++)a[n]+=p[i]*(f.coeff[2*i-6]*t[2*m]+f.coeff[2*i-5]*t[2*m+1]);
    }
    return a;
  }
  function radial(f,a,r=f.r){
    const q=f.R/r;
    let v=0,g=0;
    for(let n=f.L;n>=0;n--){v=v*q+a[n];g=g*q+(n+1)*a[n];}
    // ΔΦ in J/kg (negative convention), Δg inward in m/s².
    return {phi:-1e6*f.gm/r*v,g:1000*f.gm/(r*r)*g};
  }
  const point=(f,lat,lon)=>radial(f,spectrum(f,legendre(f.L,lat),lon));
  function probe(s){
    const f=field(s,'full'),base=point(f,s.lat,s.lon),change=point(field(s,'time'),s.lat,s.lon);
    const shown=point(field(s),s.lat,s.lon);
    return {r_km:f.r,latitude_deg:s.lat,east_deg:s.lon,
      static_phi_J_kg:-1e6*f.gm/f.r+base.phi,static_inward_m_s2:1000*f.gm/(f.r*f.r)+base.g,
      shown_delta_phi_J_kg:shown.phi,shown_delta_g_m_s2:shown.g,time_delta_g_m_s2:change.g};
  }
  // Separate latitude and longitude sums to avoid O(L²) work per pixel.
  function grid(f,w=240,h=121){
    const values=new Float64Array(w*h),potentials=new Float64Array(w*h);
    const tables=Array.from({length:w},(_,i)=>trig(f.L,i*360/w-180));
    const terms=2*f.L+2;
    for(let j=0;j<h;j++){
      const p=legendre(f.L,90-180*j/(h-1)),a=new Float64Array(terms),b=new Float64Array(terms);
      for(let n=f.first;n<=f.L;n++){
        const scale=(f.R/f.r)**n;
        for(let k=0;k<2*n+2;k++){
          const i=n*(n+1)+k,v=f.coeff[i-6]*p[i>>1]*scale;
          a[k]+=(n+1)*v;b[k]+=v;
        }
      }
      for(let x=0;x<w;x++){
        let g=0,v=0;
        for(let k=0;k<terms;k++){g+=a[k]*tables[x][k];v+=b[k]*tables[x][k];}
        values[j*w+x]=g*1000*f.gm/(f.r*f.r);potentials[j*w+x]=-v*1e6*f.gm/f.r;
      }
    }
    return {w,h,values,potentials};
  }
  // Each fully normalized real basis function has unit mean square over the sphere.
  function rms(f){
    let power=0;
    for(let n=f.first;n<=f.L;n++){
      const weight=(n+1)*(f.R/f.r)**n;
      for(let m=0;m<=n;m++){
        const j=n*(n+1)+2*m-6;
        power+=weight**2*(f.coeff[j]**2+(m?f.coeff[j+1]**2:0));
      }
    }
    return 1000*f.gm/f.r**2*Math.sqrt(power);
  }
  function series(s){
    return history(s.body).map(({date,day},i)=>{
      const f=field(s,'time',i);
      return {epoch:date??day,...point(f,s.lat,s.lon),rms:rms(f)};
    });
  }
  return {models,forcing,slr,defaults,validate,history,legendre,field,point,spectrum,radial,probe,grid,series,rms};
})();
if(typeof module==='object')module.exports=Gravity;
