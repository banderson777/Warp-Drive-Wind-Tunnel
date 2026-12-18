'use strict';
(()=>{
  const L=Lensing,$=id=>document.getElementById('sky-'+id);
  const warpNames={alcubierre:'Alcubierre bubble',natario:'Natário bubble'};
  const titleFor=id=>warpNames[id]||L.presets[id][0];
  let spatial=false,active=false,frame=0,last=null;
  const camera={yaw:.58,pitch:.36};
  const fmt=value=>Number.isFinite(value)?Number(value.toPrecision(5)).toString():'∞';
  const angleLabel=mas=>Math.abs(mas)>=3600000?fmt(mas/3600000)+'°':fmt(mas)+' mas';
  const color=['#70e9db','#eca5ff'];
  function panel(id,index){
    const node=$(id),select=document.createElement('select');
    select.id='lens-'+id;
    const label=document.createElement('label');
    label.htmlFor=select.id;label.textContent='Lens '+id.toUpperCase();
    for(const [key,[name]] of Object.entries(L.presets))select.add(new Option(name,key));
    for(const [key,name] of Object.entries(warpNames))select.add(new Option(name,key));
    const details=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='Mass, radius & distance';
    details.append(summary);
    const inputs={};
    for(const [key,name] of Object.entries({mass:'Mass · M☉',radius:'Opaque radius · km',distance:'Lens distance · AU'})){
      const input=document.createElement('input'),caption=document.createElement('label');
      input.id='lens-'+id+'-'+key;input.type='number';input.step='any';input.min='0';
      input.max=key==='mass'?1e10:1e12;
      caption.textContent=name;caption.htmlFor=input.id;
      input.oninput=()=>{select.value='custom';schedule();};
      inputs[key]=input;details.append(caption,input);
    }
    const controls=document.createElement('div'),warpInputs={};
    for(const [key,name,min,max,value] of [['speed','Speed · c',0,2,.65],['radius','Radius · ℓ',1.2,3,2.1],['width','Wall scale · ℓ',.18,.8,.37]]){
      const input=document.createElement('input'),caption=document.createElement('label');
      input.id='sky-'+id+'-'+key;input.type='number';input.min=min;input.max=max;input.step='any';input.defaultValue=value;
      caption.htmlFor=input.id;caption.textContent=name;input.onchange=schedule;
      controls.append(caption,input);warpInputs[key]=input;
    }
    node.append(label,select,details,controls);
    const plot=document.createElement('section'),title=document.createElement('h3'),canvas=document.createElement('canvas'),data=document.createElement('div');
    plot.className='plot';data.className='sky-data';canvas.tabIndex=0;
    plot.append(title,canvas,data);$('plots').append(plot);
    function preset(key,overrides={}){
      select.value=key;
      controls.hidden=!warpNames[key];details.hidden=!!warpNames[key];
      if(warpNames[key]){
        for(const input of Object.values(warpInputs))input.value=input.defaultValue;
        return;
      }
      const p={...L.params(key),...overrides};
      for(const [name,input] of Object.entries(inputs))input.value=p[name];
    }
    select.onchange=()=>{preset(select.value);schedule();};
    function read(){
      if(warpNames[select.value]){
        if(!Object.values(warpInputs).every(x=>x.value!==''&&x.validity.valid))throw Error('Check bubble parameters for lens '+id.toUpperCase()+'.');
        return {id:select.value,...Object.fromEntries(Object.entries(warpInputs).map(([k,v])=>[k,v.valueAsNumber]))};
      }
      if(!Object.values(inputs).every(x=>x.value!==''&&x.validity.valid))throw Error('Enter valid lens values for '+id.toUpperCase()+'.');
      return {id:select.value,...Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.valueAsNumber]))};
    }
    let drag;
    canvas.onpointerdown=e=>{
      if(!spatial)return;
      canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!spatial||!drag)return;
      rotate((e.clientX-drag[0])*.008,(e.clientY-drag[1])*.008);
      drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const angles={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowDown:[0,.1],ArrowUp:[0,-.1]};
      if(spatial&&Object.hasOwn(angles,e.key)){e.preventDefault();rotate(...angles[e.key]);}
    };
    return {id,index,preset,read,canvas,title,data,plot};
  }
  const plots=[panel('a',0),panel('b',1)];
  function rotate(y,p){
    camera.yaw+=y;camera.pitch=Math.max(-1.5,Math.min(1.5,camera.pitch+p));schedule();
  }
  // One reproducible star texture for both cameras. Coordinates relative to frame height.
  const texture=document.createElement('canvas');
  texture.width=2048;texture.height=1536;
  const tc=texture.getContext('2d');
  tc.fillStyle='#040917';tc.fillRect(0,0,2048,1536);
  let seed=98121;
  function rand(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  for(let i=0;i<6800;i++){
    const x=rand()*2048,y=rand()*1536,r=.55+Math.pow(rand(),8)*3.6;
    tc.fillStyle=['#d8eaff','#85bfff','#ffe4c1','#bdb3ff'][i%4];
    tc.globalAlpha=.05;tc.beginPath();tc.arc(x,y,r*2.3,0,7);tc.fill();
    tc.globalAlpha=.3+.7*rand();tc.beginPath();tc.arc(x,y,r*.65,0,7);tc.fill();
  }
  const pixels=tc.getImageData(0,0,2048,1536).data;
  function sky(ctx,w,h,m,span,radius){
    const img=ctx.createImageData(w,h),buf=img.data,stars=$('stars').checked;
    const scale=span/h,halo=radius*2.8;
    for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4){
      const x=(i+.5-w/2)*scale,y=(h/2-j-.5)*scale,r2=x*x+y*y;
      let red=4,green=9,blue=23;
      const mapped=m.warp?WarpSkyRays.map(m,x,y):L.map(m,x,y);
      if(!mapped){
        const excluded=m.warp||r2>=m.opaque**2;
        const stripe=excluded&&(i+j)%10<3;
        red=stripe?121:1;green=stripe?77:2;blue=stripe?32:7;
      }else{
        const [u,v]=mapped;
        const sx=Math.floor(1024+u*640/span),sy=Math.floor(768-v*640/span);
        if(stars&&sx>=0&&sy>=0&&sx<2048&&sy<1536){
          const n=(sy*2048+sx)*4;red=pixels[n];green=pixels[n+1];blue=pixels[n+2];
        }
        const d=Math.hypot(u-m.beta,v);
        if(d<halo){
          const edge=Math.min(1,Math.max(0,.5+(radius-d)/scale));
          const glow=Math.exp(-2*d/radius);
          red+=310*edge+165*glow;green+=180*edge+130*glow;blue+=65*edge+170*glow;
        }
      }
      buf[k]=red;buf[k+1]=green;buf[k+2]=blue;buf[k+3]=255;
    }
    ctx.putImageData(img,0,0);
    if($('grid').checked){
      ctx.save();ctx.translate(w/2,h/2);
      ctx.lineWidth=1.2;ctx.strokeStyle='#aabde035';
      ctx.beginPath();ctx.moveTo(-w/2,0);ctx.lineTo(w/2,0);ctx.moveTo(0,-h/2);ctx.lineTo(0,h/2);ctx.stroke();
      if(m.E>0&&m.E/scale<w){
        ctx.setLineDash([4,6]);ctx.strokeStyle='#69f4ddaa';ctx.beginPath();ctx.arc(0,0,m.E/scale,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle='#c9ddf8';ctx.font=Math.max(12,h*.036)+'px monospace';
    ctx.fillRect(14,h-17,h/5,2);ctx.fillText(angleLabel(span/5),14,h-25);
  }
  function scene(ctx,w,h,m,span,radius){
    const project=WarpView3D.project(w,h,8.3,camera);
    const point=(x,[u,v])=>project([x,5*u/span,5*v/span]);
    ctx.fillStyle='#060d1d';ctx.fillRect(0,0,w,h);
    function line(points,stroke,width=1){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
    }
    function circle(x,center,r,shade,fill){
      const points=Array.from({length:97},(_,i)=>point(x,[center+r*Math.cos(i*Math.PI/48),r*Math.sin(i*Math.PI/48)]));
      line(points,shade,1.5);
      if(fill){ctx.fillStyle=fill;ctx.fill();}
    }
    if(m.warp){
      const proj=WarpView3D.project(w,h,9,camera);
      if($('grid').checked){
        for(let j=-4;j<=4;j++){
          const x=m.radius*j/4,r=Math.sqrt(Math.max(0,m.radius**2-x*x));
          line(Array.from({length:49},(_,i)=>proj([x,r*Math.cos(i*Math.PI/24),r*Math.sin(i*Math.PI/24)])),'#88a6e678');
        }
      }
      for(const ray of m.rays)for(let j=0;j<(ray.angle?8:1);j++){
        const a=j*Math.PI/4;
        const pts=ray.path.filter(([x,y])=>Math.abs(y)<9).map(([x,y])=>proj([x,y*Math.cos(a),y*Math.sin(a)]));
        line(pts,'#71e8d982',1.3);
      }
      ctx.fillStyle='#fff';ctx.font=Math.max(13,h*.04)+'px monospace';
      const [x,y]=proj([-6.2,0,0]);ctx.fillText('Observer',x,y+20);
      return;
    }
    const O=point(-5,[0,0]);
    if($('grid').checked){
      for(const x of [0,5])for(let i=-4;i<=4;i++){
        const a=i*span/8;
        line([point(x,[a,-span/2]),point(x,[a,span/2])],'#5479a54d');
        line([point(x,[-span/2,a]),point(x,[span/2,a])],'#5479a54d');
      }
      line([O,point(5,[0,0])],'#a4b7cb80');
      if(m.E&&m.E<span*1.3)circle(0,0,m.E,'#64e6d5aa');
    }
    if(m.cutoff>0)circle(0,0,Math.min(m.cutoff,span),'#cd945a','#160f1aac');
    circle(5,m.beta,radius,'#ffbb60','#ffc772bb');
    for(const path of L.bundle(m,radius)){
      if(Math.hypot(...path.image)>span*1.3)continue;
      const P=point(0,path.image),S=point(5,path.source);
      if(![...P,...S].every(Number.isFinite))continue;
      line([S,P,O],color[+path.secondary]+(path.center?'ff':'45'),path.center?2.3:1);
    }
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(O[0],O[1],4,0,7);ctx.fill();
    ctx.font=Math.max(12,h*.035)+'px monospace';
    for(const [x,label] of [[-5,'Observer'],[0,'Lens'],[5,'Source']]){
      const [a,b]=point(x,[0,0]);
      ctx.fillStyle='#e7efff';ctx.fillText(label,Math.max(4,Math.min(w-ctx.measureText(label).width-4,a+6)),Math.min(h-6,b+19));
    }
  }
  function render(){
    frame=0;if(!active)return;
    const pair=$('pair').checked;
    $('b').hidden=plots[1].plot.hidden=!pair;
    $('plots').classList.toggle('comparing',pair);
    $('plots').classList.toggle('orbit',spatial);
    $('title').textContent=spatial?'Light paths in 3D':'Observer’s sky';
    $('angle').hidden=!spatial;
    $('2d').setAttribute('aria-pressed',!spatial);$('3d').setAttribute('aria-pressed',spatial);
    $('guide').textContent=spatial?'Drag either diagram or use arrow keys. Gold source → lens → observer. Teal and violet show opposite image parities. Plane spacing is schematic. Transverse positions use sky angles, greatly exaggerated.':'Gold marks the extended source. Both cameras use the same synthetic sky. Move the offset through zero to see image splitting and rings.';
    $('stars').parentElement.hidden=spatial;
    last=null;
    try{
      for(const k of ['distance','span'])if(!$(k).value||!$(k).validity.valid)throw Error('Enter a positive source distance and sky height within range.');
      const span=$('span').valueAsNumber,source=$('distance').valueAsNumber;
      const radius=span*Number($('size').value)/100,beta=span*Number($('offset').value)/100;
      $('offset-value').textContent=angleLabel(beta);$('size-value').textContent=angleLabel(radius);
      const visible=plots.slice(0,pair?2:1);
      const lenses=visible.map(p=>{
        const settings=p.read();
        return warpNames[settings.id]?{...WarpSkyRays.calculate(settings,span),beta}:L.solve(settings,source,beta);
      });
      const warp=lenses.some(m=>m.warp);
      $('warp-note').hidden=!warp;
      if(warp&&spatial)$('guide').textContent='Drag either panel or use arrow keys. Warp panels show spatial photon paths to the camera. Astronomical panels show angular thin-lens diagrams with compressed distances.';
      if(span>1e7&&lenses.some(m=>m.mass>0))throw Error('Use a sky height ≤ 10,000,000 mas for the small-angle mass lens. Choose Fit lenses.');
      if(warp&&span<3600000)$('guide').textContent+=' Narrow warp view. Choose Warp optics for a 40° example.';
      $('plots').hidden=false;
      const warnings=[];
      for(const [i,p] of visible.entries()){
        const m=lenses[i],canvas=p.canvas;
        p.title.textContent=p.id.toUpperCase()+' · '+titleFor(m.id);
        canvas.setAttribute('aria-label',p.title.textContent+' · '+$('title').textContent);
        const w=Math.max(360,Math.min(1600,Math.round(canvas.clientWidth*1.6))),h=Math.round(w/1.65);
        if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
        const ctx=canvas.getContext('2d');
        (spatial?scene:sky)(ctx,w,h,m,span,radius);
        const aligned=!!m.E&&beta===0,unblocked=(m.images||[]).filter(v=>v.visible);
        const mag=unblocked.reduce((a,img)=>a+img.flux,0);
        const centroid=aligned?0:unblocked.reduce((a,img)=>a+img.flux*img.angle,0)/mag-beta;
        const rows=m.warp?[
          ['Model speed',fmt(m.speed)+' c'],['Radius',fmt(m.radius)+' ℓ'],
          ['Wall scale',fmt(m.width)+' ℓ'],['Axial travel time',m.scans[0].time===null?'Unresolved':fmt(m.scans[0].time)+' ℓ/c'],
          ['Rays reaching screen',m.scans.filter(s=>s.source!==null).length+' / '+m.scans.length],
          ['Sky height',fmt(span/3600000)+'°']
        ]:[
          ['Einstein radius',fmt(m.E)+' mas'],
          ['Visible center images',!unblocked.length?'None':aligned?'Ring':unblocked.map(v=>fmt(v.angle)).join(' / ')+' mas'],
          ['Point magnification',fmt(mag)+' ×'],
          ['Centroid shift',mag?fmt(centroid)+' mas':'—'],
          ['Image delay',unblocked.length===2?fmt(m.delay*1e6)+' μs':'—'],
          ['Physical limb bend',m.limb!==null&&m.opaque>=m.cutoff?fmt(m.limb)+' mas':'—'],
          ['Lens distance',m.mass?fmt(m.distance)+' AU':'—']
        ];
        if(m.E>span*.46||m.E>m.opaque&&m.E<span*.01)warnings.push(p.id.toUpperCase()+': adjust sky height or use Fit lenses.');
        p.data.replaceChildren(...rows.map(([k,v])=>{
          const div=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong');
          name.textContent=k;value.textContent=v;div.append(name,value);return div;
        }));
      }
      $('status').textContent=warnings.join(' ');
      last={format:'warp-observatory-v1',angleUnit:'mas',warpScanAngles:'rad',warpLengths:'geometric',backgroundStars:$('stars').checked,guides:$('grid').checked,massUnit:'solar',distanceUnit:'AU',sourceDistancePc:source,sourceRadiusMas:radius,skyHeightMas:span,view:spatial?'3d':'2d',camera:{...camera},lenses:lenses.map(m=>m.warp?m:({...m,paths:L.bundle(m,radius)}))};
    }catch(e){$('status').textContent=e.message;$('plots').hidden=true;}
    $('save').disabled=!last;
  }
  function schedule(){if(active&&!frame)frame=requestAnimationFrame(render);}
  function mode(on,strong=false,worm=false,waves=false,quantum=false){
    byId('q-lab').hidden=!quantum;byId('q-mode').setAttribute('aria-pressed',quantum);
    byId('gw-lab').hidden=!waves;byId('gw-mode').setAttribute('aria-pressed',waves);
    byId('wh-lab').hidden=!worm;byId('wh-mode').setAttribute('aria-pressed',worm);
    byId("bh-lab").hidden=!strong;byId("bh-mode").setAttribute("aria-pressed",strong);
    active=on;$('lab').hidden=!on;byId('wind-lab').hidden=on||strong||worm||waves||quantum;
    $('mode').setAttribute('aria-pressed',on);byId('tunnel-mode').setAttribute('aria-pressed',!on&&!strong&&!worm&&!waves&&!quantum);
    if(on)schedule();else if(!strong&&!worm&&!waves&&!quantum)queue();
    history.replaceState(null,'',quantum?'#quantum':waves?'#waves':worm?'#wormholes':strong?'#black-holes':on?'#observatory':'#tunnel');
  }
  byId('q-mode').onclick=()=>mode(false,false,false,false,true);
  if(location.hash==='#quantum')mode(false,false,false,false,true);
  byId('gw-mode').onclick=()=>mode(false,false,false,true);
  if(location.hash==='#waves')mode(false,false,false,true);
  byId('wh-mode').onclick=()=>mode(false,false,true);
  if(location.hash==='#wormholes')mode(false,false,true);
  byId('bh-mode').onclick=()=>mode(false,true);
  if(location.hash==='#black-holes')mode(false,true);
  $('mode').onclick=()=>mode(true);byId('tunnel-mode').onclick=()=>mode(false);
  $('2d').onclick=()=>{spatial=false;schedule();};$('3d').onclick=()=>{spatial=true;schedule();};
  $('angle').onclick=()=>{Object.assign(camera,{yaw:.58,pitch:.36});schedule();};
  for(const k of ['span','distance','offset','size','pair','grid','stars'])$(k).oninput=schedule;
  $('align').onclick=()=>{$('offset').value=0;schedule();};
  $('fit').onclick=()=>{
    try{
      const settings=plots.slice(0,$('pair').checked?2:1).map(p=>p.read());
      const largest=Math.max(...settings.filter(p=>!warpNames[p.id]).map(p=>L.solve(p,$('distance').valueAsNumber,0).E),0);
      if(!largest&&settings.some(p=>warpNames[p.id]))$('span').value=144000000;
      if(largest)$('span').value=fmt(Math.max(.001,Math.min(1e7,largest*3.5)));
      schedule();
    }catch(e){$('status').textContent=e.message;}
  };
  function example(key){
    const [a,b,span,offset]={
      alignment:['dwarf','star',140,0],solar:['sun','jupiter',130,3],
      stellar:['clear','dwarf',120,8],eclipse:['earth','jupiter',120000,11],
      warp:['alcubierre','natario',144000000,6],
      initial:['dwarf','star',140,6]
    }[key];
    $('pair').checked=true;
    plots[0].preset(a,key==='eclipse'?{distance:1}:key==='solar'?{distance:5.5*L.pc}:{});
    plots[1].preset(b,key==='eclipse'?{distance:5.2}:{});
    $('offset').value=offset;$('span').value=span;$('size').value=2;$('distance').value=50000;
    schedule();
  }
  for(const b of document.querySelectorAll('[data-sky]'))b.onclick=()=>example(b.dataset.sky);
  $('reset').onclick=()=>{spatial=false;$('angle').click();$('stars').checked=$('grid').checked=true;example('initial');};
  $('save').onclick=()=>{
    if(!last)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(last,(_,v)=>v===Infinity?'Infinity':v,2)],{type:'application/json'}));
    a.download='observatory.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  new ResizeObserver(schedule).observe($('plots'));
  example('initial');
  if(location.hash==='#observatory')mode(true);
})();
