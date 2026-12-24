'use strict';
const GravityRender=(()=>{
  const G=Gravity,rad=Math.PI/180,clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const colors=[[45,75,207],[47,195,239],[41,91,137],[30,44,73],[165,90,70],[251,154,68],[255,231,139]];
  const ramp=Array.from({length:513},(_,i)=>{
    const n=i*6/512,k=Math.min(5,Math.floor(n));
    return colors[k].map((a,j)=>Math.round(a+(colors[k+1][j]-a)*(n-k)));
  });
  function color(v){return ramp[clamp(Math.round(256+v*256),0,512)];}
  function line(c,path,stroke,width=1,fill=null){
    c.beginPath();
    for(const [x,y] of path)c.lineTo(x,y);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    c.lineWidth=width;c.strokeStyle=stroke;c.stroke();
  }
  function marker(c,x,y){
    c.save();c.translate(x,y);
    c.strokeStyle='#030c1b';c.lineWidth=7;c.beginPath();c.arc(0,0,12,0,2*Math.PI);c.stroke();
    c.strokeStyle='#ffffff';c.lineWidth=3;c.stroke();
    for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5]){
      c.rotate(Math.PI/2);line(c,[[16,0],[25,0]],'#ffffff',3);
    }
    c.restore();
  }
  function text(c,str,x,y,align='center'){
    c.fillStyle='#c1d4ed';c.textAlign=align;c.font='21px monospace';c.fillText(str,x,y);
  }
  const wrap=lon=>((lon+180)%360+360)%360-180;
  function location(s,x,y){
    if(s.view==='map'){
      if(x<20||x>780||y<128||y>508)return null;
      return [(318-y)*180/380,(x-400)*360/760];
    }
    const u=(x-400)/286,v=(318-y)/286,w=1-u*u-v*v;
    if(w<0)return null;
    const z=Math.sqrt(w),a=s.pitch*rad;
    return [Math.asin(clamp(v*Math.cos(a)+z*Math.sin(a),-1,1))/rad,
      wrap(s.yaw+Math.atan2(u,z*Math.cos(a)-v*Math.sin(a))/rad)];
  }
  function project(s,lat,lon){
    if(s.view==='map')return [400+lon*760/360,318-lat*380/180];
    const a=s.pitch*rad,l=(lon-s.yaw)*rad,p=lat*rad;
    const x=Math.cos(p)*Math.sin(l),y=Math.sin(p),z=Math.cos(p)*Math.cos(l);
    if(y*Math.sin(a)+z*Math.cos(a)<0)return null;
    return [400+286*x,318-286*(y*Math.cos(a)-z*Math.sin(a))];
  }
  let cached,indices,weights,shade;
  function projection(s,w,h){
    const key=[s.view,s.yaw,s.pitch,w,h].join();
    if(key===cached)return;
    cached=key;indices=new Int32Array(800*636).fill(-1);
    weights=new Float32Array(800*636*2);shade=new Float32Array(800*636);
    const flat=s.view==='map';
    for(let y=0;y<636;y++)for(let x=0;x<800;x++){
      const point=location(s,x,y);
      if(!point)continue;
      const [lat,lon]=point,i=800*y+x;
      const u=(lon+180)/360*w,v=(90-lat)/180*(h-1),j=Math.min(h-2,Math.floor(v));
      indices[i]=j*w+Math.floor(u)%w;weights[i*2]=u%1;weights[i*2+1]=v-j;
      const a=(x-400)/286,b=(318-y)/286;
      shade[i]=flat?1:.65+.45*Math.sqrt(Math.max(0,1-a*a-b*b))+.18*(b-a);
    }
  }
  function globe(canvas,s,grid,limit){
    const {w,h,values}=grid,c=canvas.getContext('2d');
    projection(s,w,h);
    const img=c.createImageData(800,636),px=img.data;
    for(let i=0;i<indices.length;i++){
      const j=indices[i];
      if(j<0)continue;
      const k=(j+1)%w?j+1:j+1-w,u=weights[i*2],v=weights[i*2+1];
      const f=(values[j]*(1-u)+values[k]*u)*(1-v)+(values[j+w]*(1-u)+values[k+w]*u)*v;
      const rgb=color(f/limit);
      for(let a=0;a<3;a++)px[4*i+a]=rgb[a]*shade[i];
      px[4*i+3]=255;
    }
    c.putImageData(img,0,0);
    function curve(fn,highlight=false){
      c.beginPath();let move=true;
      for(let a=-180;a<=180;a++){
        const pt=fn(a);
        if(!pt){move=true;continue;}
        if(move)c.moveTo(...pt);else c.lineTo(...pt);
        move=false;
      }
      c.strokeStyle=highlight?'#edfffaad':'#bbdcff45';c.lineWidth=highlight?2:1;c.stroke();
    }
    for(let l=-180;l<180;l+=30)curve(a=>project(s,a/2,l));
    for(let p=-60;p<=60;p+=30)curve(a=>project(s,p,a));
    c.setLineDash([7,7]);curve(a=>project(s,s.lat,a),true);c.setLineDash([]);
    if(s.view==='globe'){
      c.save();c.shadowColor='#57acff';c.shadowBlur=19;
      c.strokeStyle='#8fc5efaa';c.lineWidth=2;c.beginPath();c.arc(400,318,286,0,Math.PI*2);c.stroke();c.restore();
    }else{
      for(const l of [-120,-60,0,60,120])text(c,l+'°',400+l*760/360,540);
      text(c,'90° N',400,105);text(c,'90° S',400,588);
    }
    const pin=project(s,s.lat,s.lon);
    if(pin)marker(c,...pin);else text(c,'Probe on far side',400,628);
  }
  // Longitude is the azimuth around the well. Height is a scaled potential,
  // not a literal embedding. Leave an open sector for the near-side cutaway.
  function well(canvas,s,f,limit,gain){
    const c=canvas.getContext('2d'),p=G.legendre(f.L,s.lat);
    c.clearRect(0,0,800,636);
    const base=1e6*f.gm/f.r;
    function project(a,q,v){
      return [400+89*q*Math.sin(a),176-32*q*Math.cos(a)+364*(1/q-.25-gain*v/base)];
    }
    const rings=32,n=168;
    const slices=Array.from({length:n+1},(_,i)=>{
      const a=(-135+270*i/n)*rad,spec=G.spectrum(f,p,s.yaw+a/rad);
      return Array.from({length:rings+1},(_,j)=>{
        const q=1+3*(j/rings)**1.6,d=G.radial(f,spec,q*f.r);
        return {xy:project(a,q,d.phi),val:d.g/limit};
      });
    });
    // Draw inner and outer reference rings, including the omitted quarter.
    for(const q of [1,2,3,4]){
      c.setLineDash([5,8]);
      line(c,Array.from({length:61},(_,i)=>project((135+i*1.5)*rad,q,0)),'#86a3cc80',1.5);
      c.setLineDash([]);
    }
    for(let j=rings-1;j>=0;j--)for(let i=0;i<n;i++){
      const u=slices[i][j],v=slices[i+1][j],a=slices[i][j+1],b=slices[i+1][j+1];
      const rgb=color((u.val+v.val+a.val+b.val)/4);
      const fill='rgb('+rgb.join(',')+')';
      line(c,[u.xy,a.xy,b.xy,v.xy],fill,1.7,fill);
    }
    for(let i=0;i<=n;i+=4)line(c,slices[i].map(t=>t.xy),i===n/2?'#bcffeacc':'#98bbde75',i===n/2?2:1);
    for(let j=0;j<=rings;j+=2)line(c,slices.map(t=>t[j].xy),j===0?'#ffeec9':'#acd7f88c',j===0?2.6:1.2);
    if(gain){
      c.setLineDash([5,6]);
      line(c,Array.from({length:n+1},(_,i)=>project((-135+270*i/n)*rad,1,0)),'#93e6dfbb',1.5);
      c.setLineDash([]);
    }
    const angle=wrap(s.lon-s.yaw);
    if(Math.abs(angle)<=135){
      const spec=G.spectrum(f,p,s.lon);
      const profile=Array.from({length:90},(_,i)=>{
        const q=1+3*(i/89)**1.6;
        return project(angle*rad,q,G.radial(f,spec,f.r*q).phi);
      });
      line(c,profile,'#fff8e4',2.5);marker(c,...profile[0]);
    }
    text(c,'4r₀',400,34);
    text(c,'r₀',400,572);
    text(c,'−GM/r',34,596,'left');
    text(c,'ΔΦ × '+gain.toLocaleString('en-US'),766,596,'right');
  }
  function chart(canvas,values,index,format,global){
    const c=canvas.getContext('2d'),w=canvas.width=Math.max(600,Math.round(canvas.clientWidth*2)),h=canvas.height=154;
    const peak=Math.max(1e-26,...values.map(Math.abs));
    const X=i=>128+(w-150)*i/(values.length-1),Y=v=>global?137-v/peak*120:77-v/peak*60;
    for(const v of global?[0,peak/2,peak]:[-peak,0,peak]){
      line(c,[[128,Y(v)],[w-22,Y(v)]],v?'#2b3f59':'#6e829c',1.6);
      text(c,format(v),112,Y(v)+7,'right');
    }
    const points=values.map((g,i)=>[X(i),Y(g)]);
    line(c,points,'#7ee9da',3.5);
    const [x,y]=points[index];
    line(c,[[x,4],[x,h-4]],'#ffd082',2);
    c.fillStyle='#ffd082';c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.fill();
  }
  return {globe,well,chart,location,wrap,colors};
})();
