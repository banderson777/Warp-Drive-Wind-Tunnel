'use strict';
const OrbitRender=(()=>{
  const O=Orbits,clamp=(x,a,b)=>Math.min(b,Math.max(x,a)),tau=2*Math.PI;
  const palette=[[6,17,43],[20,45,106],[36,96,165],[23,141,173],[71,209,186],[237,211,119],[254,150,67]];
  const ramp=Array.from({length:1025},(_,j)=>{
    const a=j*6/1024,k=Math.min(5,Math.floor(a));
    return palette[k].map((v,i)=>Math.round(v+(palette[k+1][i]-v)*(a-k)));
  });
  function bounds(s,m,solar=false){
    if(solar)return {center:m.pos[2],half:1.34*O.AU};
    return {pair:{center:m.pos[0],half:495000},earth:{center:m.pos[0],half:22000},
      moon:{center:m.pos[1],half:7000},probe:{center:m.p,half:50000}}[s.focus];
  }
  function line(c,points,col,w=1){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function label(c,x,y,str,color='#f0f6ff',align='center',size=14){
    c.font='600 '+size+'px system-ui';c.textAlign=align;c.lineJoin='round';
    c.lineWidth=4;c.strokeStyle='#041128';c.strokeText(str,x,y);c.fillStyle=color;c.fillText(str,x,y);
  }
  function disc(c,x,y,r,color,fill=true){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(fill){c.fillStyle=color;c.fill();}else{c.strokeStyle=color;c.lineWidth=1.6;c.stroke();}
  }
  // Trace one vertical strip per column, back to front. Retain the visible
  // world-space Y for each screen pixel so even sloping surfaces are pickable.
  function surfacePlot(canvas,well,solar,half,cx,cy,z,F,N=solar?160:256){
    const W=canvas.width=solar?470:820,H=canvas.height=well?Math.round(W*.81):W;
    const c=canvas.getContext('2d'),img=c.createImageData(W,H),pixels=img.data,pick=new Float64Array(W*H).fill(NaN);
    const pad=Math.round(W*.065),width=W-2*pad,h=well?W*.50:width,top=well?W*.045:pad;
    const X=i=>cx+half*(2*(i-pad)/width-1),Y=t=>cy+half*(1-2*t);
    const sample=(i,t)=>F(X(i),Y(t),z);
    const a=[];
    for(let j=0;j<=32;j++)for(let i=0;i<=32;i++)a.push(sample(pad+width*i/32,j/32));
    a.sort((x,y)=>x-y);
    const mid=a[544],scale=Math.max((a[1060]-a[28])*.15,1e-14);
    const depth=v=>Math.asinh((mid-v)/scale);
    const D=Math.max(.5,depth(a[3])),U=Math.min(-.5,depth(a[1085]));
    const shade=v=>clamp((depth(v)-U)/(D-U),0,1);
    const py=(t,q)=>top+h*t+(well?W*.19*q:0);
    const project=(x,y)=>{
      const t=.5-(y-cy)/(2*half),q=shade(F(x,y,z));
      return [W/2+(x-cx)/half*width/2,py(t,q)];
    };
    const lines=solar?16:24;
    for(let i=pad;i<W-pad;i++){
      const u=(i-pad)/width,meshX=Math.abs(u*lines-Math.round(u*lines))<.019;
      let q0=shade(sample(i,0)),y0=py(0,q0);
      for(let j=1;j<=N;j++){
        const q1=shade(sample(i,j/N)),y1=py(j/N,q1);
        const end=Math.ceil(Math.max(y1,y0));
        for(let y=Math.ceil(Math.min(y0,y1));y<end;y++){
          const b=(y-y0)/(y1-y0),q=q0+(q1-q0)*b,t=(j-1+b)/N;
          const rgb=ramp[Math.round(clamp(q,0,1)*1024)],idx=y*W+i;
          const mesh=well?(meshX||Math.abs(t*lines-Math.round(t*lines))<.027):Math.abs(q*15-Math.round(q*15))<.039;
          const light=well?clamp(1+(q1-q0)*N*.055,.46,1.23):1;
          for(let k=0;k<3;k++)pixels[4*idx+k]=rgb[k]*light+(mesh?49:0);
          pixels[4*idx+3]=255;pick[idx]=Y(t);
        }
        q0=q1;y0=y1;
      }
    }
    c.putImageData(img,0,0);
    return {c,W,H,project,pick,X};
  }
  function draw(canvas,s,m,solar){
    const {center,half}=bounds(s,m,solar),[cx,cy]=center,z=m.p[2],well=s.view==='well';
    const layer=solar?'total':s.layer,F=O.surface(m.pos,layer);
    const {c,W,H,project,pick,X}=surfacePlot(canvas,well,solar,half,cx,cy,z,F);
    const width=W-2*Math.round(W*.065),h=well?W*.50:width;
    const inFrame=([x,y])=>Math.max(Math.abs(x-cx),Math.abs(y-cy))<=half;
    const fs=Math.round(clamp(15*W/Math.max(260,canvas.clientWidth),17,29));
    if(solar||s.focus==='pair'){
      const path=[];
      for(let i=64;i>=0;i--){
        const pos=O.positions(s.ms-i*(solar?365.256:27.32)*O.day/64);
        path.push(project(...(solar?O.sub(m.pos[2],pos[2]):pos[1])));
      }
      c.setLineDash([7,6]);line(c,path,'#e7f6ffb0',2);c.setLineDash([]);
    }
    const labels=[];
    function body(i,title){
      const v=m.pos[i];if(!inFrame(v))return;
      const [x,y]=project(...v),r=solar?(i===2?16:8):i===1?10:17;
      const color=['#71ccff','#f0ede1','#ffd66a'][i];
      const glow=c.createRadialGradient(x,y,r*.5,x,y,r*2.5);
      glow.addColorStop(0,color+'ac');glow.addColorStop(1,color+'00');disc(c,x,y,r*2.5,glow);
      const sphere=c.createRadialGradient(x-r*.3,y-r*.45,0,x,y,r);
      sphere.addColorStop(0,'white');sphere.addColorStop(.44,color);sphere.addColorStop(1,['#1248c8','#717887','#fb7521'][i]);
      disc(c,x,y,r,sphere);disc(c,x,y,r,color,false);
      const tx=clamp(x,fs*title.length*.31+6,W-fs*title.length*.31-6);
      labels.push([tx,y<fs*2.4?y+r+fs+5:y-r-9,title,color]);
    }
    if(solar){body(2,'Sun');body(0,'Earth + Moon');}
    else{
      for(const [i,b] of O.bodies.entries())body(i,b.name);
      if(!inFrame(m.pos[2])){
        const [x,y]=O.sub(m.pos[2],center),d=Math.hypot(x,y);
        const a=W*.5+x/d*W*.403,b=H*.5-y/d*H*.414;
        line(c,[[a,b],[a+22*x/d,b-22*y/d]],'#ffd66a',3);
        disc(c,a+22*x/d,b-22*y/d,6,'#ffd66a');
        label(c,a-32*x/d,b+31*y/d+5,'Sun','#ffde89','center',fs);
      }
    }
    if(inFrame(m.p)){
      const [x,y]=project(...m.p),[u,v]=layer==='total'?m.g:m[layer],mag=Math.hypot(u,v);
      disc(c,x,y,10,'#081326',false);disc(c,x,y,8,'white',false);disc(c,x,y,3,'white');
      if(mag>1e-20){
        const angle=Math.atan2(-v*(h/width),u),dx=Math.cos(angle),dy=Math.sin(angle),l=solar?31:49;
        const pt=(a,b)=>[x+dx*a-dy*b,y+dy*a+dx*b];
        const shaft=[pt(10,0),pt(l,0),pt(l-9,-5),pt(l,0),pt(l-9,5)];
        line(c,shaft,'#0a1731',5);line(c,shaft,'white',2.3);
      }
    }
    for(const [x,y,title,color] of labels)label(c,x,y,title,color,'center',fs);
    label(c,12,H-10,solar?'2.68 AU':(2*half).toLocaleString('en-US')+' km across','#bdd0e6','left',fs-1);
    if(!inFrame(m.p))label(c,W-12,H-10,'Probe outside','#f7c788','right',fs-1);
    return (u,v)=>{
      const i=Math.floor(u*W),j=Math.floor(v*H),y=pick[j*W+i];
      if(Number.isFinite(y))return [X(i),y,z];
    };
  }
  function chart(canvas,values,index,fmt){
    const W=canvas.width=Math.max(650,canvas.clientWidth*2),H=canvas.height=206;
    const c=canvas.getContext('2d'),low=Math.min(...values),high=Math.max(...values);
    const X=i=>184+i*(W-204)/(values.length-1),Y=v=>high===low?103:180-(v-low)/(high-low)*154;
    for(const [v,y] of [[low,180],[(low+high)/2,103],[high,26]]){
      line(c,[[184,y],[W-20,y]],'#354660',1.5);label(c,171,y+7,fmt(v),'#b1c6de','right',24);
    }
    const pts=values.map((v,i)=>[X(i),Y(v)]);
    line(c,pts,'#75e6d7',3);
    const [x,y]=pts[index];line(c,[[x,6],[x,200]],'#ffca76',2);disc(c,x,y,7,'#ffca76');
  }
  function profile(canvas,s,m){
    const W=canvas.width=Math.max(640,canvas.clientWidth*2),H=canvas.height=310;
    const c=canvas.getContext('2d'),F=O.surface(m.pos,'relative');
    const X=t=>94+(W-114)*(t+.15)/1.3,Y=v=>60+118*Math.log10(v);
    const y=t=>Y(-F(...O.scale(m.pos[1],t))/1e6);
    for(const level of [1,3,10,30,100]){
      line(c,[[94,Y(level)],[W-20,Y(level)]],'#273e59',2);
      label(c,82,Y(level)+7,'−'+level,'#b1c6de','right',24);
    }
    for(const t of [0,1]){
      line(c,[[X(t),42],[X(t),H-9]],'#637b98',2);
      label(c,X(t),28,t?'Moon':'Earth',t?'#e7e5de':'#82d0ff','center',26);
    }
    const pts=Array.from({length:1301},(_,i)=>{const t=(i-150)/1000;return [X(t),y(t)];});
    line(c,pts,'#73e4d8',4);
    if(s.origin>=4){
      const t=s.origin===4?.5:s.xyz[0]/100;
      line(c,[[X(t),37],[X(t),H-9]],'#ffcc84',2);disc(c,X(t),y(t),8,'#ffcc84');
    }
  }
  return {draw,chart,bounds,profile,surfacePlot,disc,label,line};
})();
