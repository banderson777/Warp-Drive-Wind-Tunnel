'use strict';
(()=>{
  const O=TransformationOptics,$=id=>document.getElementById('to-'+id);
  const {X,Y,R}=O,tau=2*Math.PI;
  const mint='#6ce8d5',gold='#ffc16b',violet='#c6a4ff',dim='#a2b8d2';
  const initial={yaw:.42,pitch:.36},camera={...initial};
  let spatial=false,frame=0,playing=false,start=0;
  const fmt=x=>x===null?'—':Math.abs(x)<1e-12?'0':Math.abs(x)<.001?x.toExponential(2):String(Number(x.toPrecision(5)));
  const fields={
    core:['Large radius / R',.3,.85,.01,.62],ratio:['Small / large',.08,1,.01,.24],
    radius:['Lens radius',.6,1.7,.01,1.35],
    index:['Index magnitude',1,2.5,.01,1],thickness:['Thickness',1,3,.05,2.5],
    beta:['Warp β',-.75,.75,.01,.5],width:['Wall width',.1,.4,.01,.2],coupling:['Coupling scale',0,1,.01,1]
  };
  function keys(p){
    if(O.radial(p))return ['core','ratio'];
    if(O.slab(p))return ['index','thickness'];
    if(p.id==='tamm')return ['beta','width','coupling'];
    return p.id==='lens'?['radius']:[];
  }
  function info(p){
    if(O.radial(p)){
      const {a,d}=O.radii(p);
      return ['εᵣ = μᵣ','εₜ = μₜ','Virtual core radius '+fmt(d)+' maps to physical radius '+fmt(a)+' inside R = 1.35. The two curves give radial and tangential relative tensors. A finite transformed core can transmit rays. Replacing it with an obstacle changes the problem.','https://arxiv.org/abs/physics/0607205','Schurig, Pendry & Smith · transformation media'];
    }
    if(O.slab(p))return ['Signed n',null,'Snell’s law uses the signed index for the transmitted ray. Both faces are parallel. Use a point source to see refraction. The slab extends beyond the diagram. No reflection or evanescent-wave amplification is modeled.','https://pubmed.ncbi.nlm.nih.gov/11292865/','Shelby, Smith & Schultz · negative refraction'];
    if(p.id==='lens')return ['Index n',null,'Inside the sphere n² = 2 − (r/R)². Parallel rays entering the lens focus on the opposite surface. Rays outside the aperture pass straight through.','https://www.nature.com/articles/s41377-020-00431-3','Gradient-index lenses · Luneburg profile'];
    if(p.id==='tamm')return ['γ⊥','Γₓ','A stationary equivalent medium for the boosted Alcubierre metric. The longitudinal response is 1. Teal gives the transverse response and violet the signed magnetoelectric term. β is the signed warp parameter in units of c. '+(p.coupling===1?'Full coupling uses the published tensors.':'Reduced coupling is a synthetic control and breaks exact metric equivalence.'),'https://arxiv.org/abs/1101.0044','Anderson, Mackay & Lakhtakia · Eqs. 10, 11, 18'];
    return ['Index n',null,'Straight paths in an isotropic vacuum with unit relative permittivity and permeability. Use this control to check the source and reference paths.','https://arxiv.org/abs/physics/0607205','Vacuum and coordinate transformations'];
  }
  function element(tag,parent,text,cls){
    const el=document.createElement(tag);parent.append(el);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function turn(dx,dy){
    camera.yaw+=dx;camera.pitch=Math.max(-1.45,Math.min(1.45,camera.pitch+dy));schedule();
  }
  function panel(id){
    const box=element('fieldset',$('controls'));element('legend',box,'Medium '+id);
    const select=element('select',box);select.setAttribute('aria-label','Medium '+id);
    for(const [key,title] of Object.entries(O.names))select.add(new Option(title,key));
    const controls={};
    for(const [key,[name,min,max,step,value]] of Object.entries(fields)){
      const row=element('div',box),label=element('label',row,name),out=element('output',label),slider=element('input',row);
      slider.type='range';slider.id='to-'+id+'-'+key;label.htmlFor=slider.id;
      Object.assign(slider,{min,max,step,defaultValue:value});slider.oninput=schedule;
      controls[key]={row,out,slider};
    }
    function change(){
      const visible=keys({id:select.value});
      for(const [key,c] of Object.entries(controls))c.row.hidden=!visible.includes(key);
      schedule();
    }
    select.onchange=change;
    function set(name,options={}){
      select.value=name;
      for(const [k,c] of Object.entries(controls))c.slider.value=options[k]??c.slider.defaultValue;
      change();
    }
    const plot=element('section',$('plots'),'','plot'),title=element('h3',plot);
    const canvas=element('canvas',plot),chart=element('canvas',plot,'','to-chart');
    const caption=element('div',plot,'','to-caption'),data=element('div',plot,'','sky-data');
    const details=element('details',plot);element('summary',details,'Model & research');
    const note=element('p',details),link=element('a',details);
    let drag,cache,key,last;
    canvas.tabIndex=0;chart.setAttribute('aria-label','Material profile '+id+' along the positive x-axis');
    canvas.onpointerdown=e=>{
      if(!spatial)return;
      canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag||!spatial)return;
      turn((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
      if(spatial&&Object.hasOwn(d,e.key)){e.preventDefault();turn(...d[e.key]);}
    };
    chart.onclick=e=>{
      const rect=chart.getBoundingClientRect();
      $('probe').value=320*((e.clientX-rect.left)/rect.width-.15)/.8;sample();
    };
    function update(){
      const p={id:select.value},fan=$('source').value==='fan';
      for(const k of keys(p)){
        const {slider,out}=controls[k];p[k]=slider.valueAsNumber;
        if(out.textContent!==fmt(p[k]))out.textContent=fmt(p[k]);
      }
      const next=JSON.stringify([p,fan]);
      if(key!==next){
        cache={p,fan,...O.solve(p,fan)};key=next;
        title.textContent=id+' · '+O.names[p.id]+(p.id==='tamm'&&p.coupling!==1?' · modified':'');
        const [, ,description,url,citation]=info(p);
        note.textContent=description;link.textContent=citation;link.href=url;
      }
      return cache;
    }
    function draw(t,i,j){
      const c=update(),{p,rays,samples}=c,ray=rays[i];
      const state=[key,i,j,spatial,chart.clientWidth].join('|');
      if(last!==state){
        const [first,second]=info(p);
        caption.replaceChildren();
        element('span',caption,first+' = '+fmt(samples[j][1]),'to-first');
        if(second)element('span',caption,'   ·   '+second+' = '+fmt(samples[j][2]),'to-second');
        materialPlot(chart,samples,j);
        const rows=[['Right edge',rays.filter(r=>r.boundary==='right').length+' / 17'],
          ['Selected ray exit',ray.boundary],['Exit angle from +x',ray.angle===null?'—':fmt(ray.angle)+'°'],
          ['Geometric length',fmt(ray.length)]];
        if(p.id==='tamm')rows.push(['Max dispersion residual',fmt(Math.max(...rays.map(r=>r.drift)))]);
        data.replaceChildren();
        for(const [k,v] of rows){const row=element('div',data);element('span',row,k);element('strong',row,v);}
        canvas.setAttribute('aria-label',title.textContent+(spatial?' rotatable 3D rays':' meridional rays'));
        last=state;
      }
      diagram(canvas,c,t,i,j);return ray;
    }
    return {set,draw,update};
  }
  function setup(canvas,aspect){
    const w=Math.max(560,Math.round(canvas.clientWidth*1.6)),h=Math.round(w/aspect);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#060e1c';ctx.fillRect(0,0,w,h);
    ctx.font=Math.round(w*.026)+'px monospace';ctx.lineJoin='round';
    function line(points,stroke,width=1.5){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      ctx.strokeStyle=stroke;ctx.lineWidth=w*width/800;ctx.stroke();
    }
    function dot([x,y],color,size=.0055){
      ctx.beginPath();ctx.arc(x,y,w*size,0,tau);ctx.fillStyle=color;ctx.fill();
    }
    function text(s,x,y,align='center',color=dim){
      ctx.textAlign=align;ctx.lineWidth=w*.006;ctx.strokeStyle='#060e1c';ctx.strokeText(s,w*x,h*y);
      ctx.fillStyle=color;ctx.fillText(s,w*x,h*y);
    }
    return {w,h,ctx,line,dot,text};
  }
  function materialPlot(canvas,samples,j){
    const {w,h,line,dot,text}=setup(canvas,4.8);
    const values=samples.flatMap(s=>s.slice(1)),lo=Math.min(0,...values),hi=Math.max(1,...values);
    const x=i=>w*(.15+.8*i/320),y=v=>h*(.74-.6*(v-lo)/(hi-lo));
    for(const v of [lo,hi,0])line([[x(0),y(v)],[x(320),y(v)]],'#31425e');
    text(String(+hi.toPrecision(3)),.13,.21,'right');text(String(+lo.toPrecision(3)),.13,.76,'right');
    text('0',.15,.94);text('x · material profile',.55,.94);text('3.2',.95,.94);
    line([[x(j),y(lo)],[x(j),y(hi)]],gold,2);
    for(let i=1;i<samples[0].length;i++){
      const color=i===1?mint:violet;
      line(samples.map((s,k)=>[x(k),y(s[i])]),color,2.6);
      dot([x(j),y(samples[j][i])],color,.007);
    }
  }
  function marker(ray,t){
    let remaining=ray.length*t;
    for(let j=1;j<ray.path.length;j++){
      const [x,y]=ray.path[j-1],[u,v]=ray.path[j],d=Math.hypot(u-x,v-y);
      if(d&&remaining<=d)return [x+(u-x)*remaining/d,y+(v-y)*remaining/d];
      remaining-=d;
    }
    return ray.path.at(-1);
  }
  function diagram(canvas,{p,rays,fan},t,i,j){
    const {w,h,ctx,line,dot,text}=setup(canvas,1.6);
    const project=spatial?WarpView3D.project(w,h,3.7,camera):([x,y])=>[w*(.5+.45*x/X),h*(.5-.45*y/Y)];
    const segment=(points,color,width)=>line(points.map(project),color,width);
    const ring=(fn,color,width=1.6)=>segment(Array.from({length:81},(_,i)=>fn(tau*i/80)),color,width);
    function shell(a,b,color){
      if(!spatial){
        const [x,y]=project([0,0]),rx=.45*w*a/X,ry=.45*h*b/Y;
        ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);
        const gl=ctx.createRadialGradient(x,y,0,x,y,rx);
        gl.addColorStop(0,color+'0a');gl.addColorStop(1,color+'30');ctx.fillStyle=gl;ctx.fill();
        ctx.strokeStyle=color;ctx.lineWidth=w*.002;ctx.stroke();
      }else{
        for(let k=0;k<8;k++){
          const u=k*tau/16;
          ring(v=>[a*Math.cos(v),b*Math.sin(v)*Math.cos(u),b*Math.sin(v)*Math.sin(u)],color+'66');
        }
        for(let k=-3;k<=3;k++){
          const x=k/4,r=b*Math.sqrt(1-x*x);
          ring(v=>[a*x,r*Math.cos(v),r*Math.sin(v)],color+'77');
        }
      }
    }
    if(!spatial){
      for(let k=-6;k<=6;k++)segment([[k/2,-Y],[k/2,Y]],'#14243a');
      for(let k=-4;k<=4;k++)segment([[-X,k/2],[X,k/2]],k?'#14243a':'#354860');
    }
    if(O.slab(p)){
      const d=p.thickness/2,color=p.id==='negative'?violet:'#70a5fa';
      if(!spatial){
        const x=project([-d,0])[0];ctx.fillStyle=color+'24';ctx.fillRect(x,h*.05,w-2*x,h*.9);
      }
      for(const x of [-d,d]){
        if(spatial)ring(v=>[x,Y*Math.cos(v),Y*Math.sin(v)],color);
        for(let k=spatial?-4:0;k<=(spatial?4:0);k++){
          const z=k*.4,r=Math.sqrt(Y*Y-z*z);
          segment([[x,-r,z],[x,r,z]],spatial?color+'65':color,2);
        }
      }
    }else if(O.radial(p)){
      shell(R,R,'#679aff');const {a}=O.radii(p);shell(a,a,violet);
    }else if(p.id==='lens')shell(p.radius,p.radius,'#679aff');
    else if(p.id==='tamm'){
      const a=1/Math.sqrt(1-p.beta*p.beta);
      shell(a,1,violet);
      if(!spatial)for(const r of [1-p.width,1+p.width])ring(v=>[r*a*Math.cos(v),r*Math.sin(v)],'#b597ff60');
    }
    if($('ref').checked){
      ctx.setLineDash([5,6]);
      for(const {b} of rays){
        const scale=fan&&Math.abs(2*b)>Y?Y/Math.abs(2*b):1;
        segment([[-X,fan?0:b,0],[(2*scale-1)*X,fan?2*b*scale:b,0]],'#b7c9e16a');
      }
      ctx.setLineDash([]);
    }
    function drawRay(ray,phi,color,weight){
      const c=Math.cos(phi),s=Math.sin(phi),point=([x,y])=>project([x,y*c,y*s]);
      const path=ray.path;
      const pts=[];
      const step=p.id==='tamm'?4:1;
      for(let k=0;k<path.length-1;k+=step)pts.push(point(path[k]));
      pts.push(point(path.at(-1)));line(pts,color,weight);
      if(!phi)dot(point(marker(ray,t)),'#fcfdff',ray===rays[i] ? .008 : .004);
    }
    if(spatial)for(let k=1;k<6;k++)for(const ray of rays)if(ray.b)drawRay(ray,k*tau/12,'#62dace48',1.4);
    for(const ray of rays)if(ray!==rays[i])drawRay(ray,0,mint+'c5',2);
    drawRay(rays[i],0,gold,3.6);
    const pos=project([j/100,0,0]);dot(pos,'#060e1c',.01);dot(pos,gold,.0065);
    text(spatial?'Axial sweep · 3D':'Meridional slice',.045,.079,'left');
    text('b = '+fmt(rays[i].b),.95,.079,'right',gold);
    if(!spatial){text('−3.2',.05,.988);text('0',.5,.988);text('+3.2',.94,.988);}
  }
  const panels=[panel('A'),panel('B')];
  function stop(){playing=false;$('play').textContent='Play';}
  function render(now){
    frame=0;
    if($('lab').hidden){stop();return;}
    if(playing)$('time').value=(Math.max(0,now-start)%6000)/30;
    const t=$('time').valueAsNumber/200,i=8+$('ray').valueAsNumber,j=$('probe').valueAsNumber;
    $('progress').textContent=fmt(100*t)+'%';
    const [a,b]=panels.map(panel=>panel.draw(t,i,j));
    const summary='Selected path · B minus A = '+fmt(b.length-a.length)+' length units.'+
      (a.boundary===b.boundary?'':' The two rays leave through different boundaries.');
    if($('summary').textContent!==summary)$('summary').textContent=summary;
    if(playing)schedule();
  }
  function views(on){
    spatial=on;$('flat').setAttribute('aria-pressed',!on);$('space').setAttribute('aria-pressed',on);
    $('plots').classList.toggle('orbit',on);$('angle').hidden=!on;
    $('guide').textContent=on?'Drag or use arrow keys to rotate both views. Faint rays repeat the slice around the beam axis.':'Gold marks the selected ray and the material probe on the x-axis. Use the slider to trace the path.';
    schedule();
  }
  function sample(){
    $('impact').textContent=fmt(.16*$('ray').valueAsNumber);
    $('x').textContent=fmt($('probe').valueAsNumber/100);
    schedule();
  }
  function pair(key,a,b,fan=false){
    $(key).onclick=()=>{
      stop();$('time').value=100;$('source').value=fan?'fan':'parallel';
      panels[0].set(...a);panels[1].set(...b);
    };
  }
  pair('warp',['cloak'],['tamm']);
  pair('core',['cloak'],['focus']);
  pair('refract',['glass',{index:1.5}],['negative'],true);
  pair('lens',['vacuum'],['lens']);
  pair('reverse',['tamm'],['tamm',{beta:-.5}]);
  pair('coupling',['tamm'],['tamm',{coupling:0}]);
  $('flat').onclick=()=>views(false);$('space').onclick=()=>views(true);
  $('angle').onclick=()=>{Object.assign(camera,initial);schedule();};
  $('play').onclick=()=>{
    if(playing){stop();return;}
    start=performance.now()-$('time').valueAsNumber*30;
    playing=true;$('play').textContent='Pause';schedule();
  };
  $('time').oninput=()=>{stop();schedule();};
  $('ray').oninput=$('probe').oninput=sample;
  $('source').onchange=$('ref').onchange=schedule;
  $('save').onclick=()=>{
    const record={format:'transformation-optics-v1',camera,spatial,reference:$('ref').checked,
      units:'Dimensionless lengths, degrees from +x. Samples are [x, ...profile]. Markers use geometric length fraction.',
      selectedB:.16*$('ray').valueAsNumber,probeX:$('probe').valueAsNumber/100,fraction:$('time').valueAsNumber/200,
      panels:panels.map(panel=>{const c=panel.update();return {...c,profile:info(c.p).slice(0,2).filter(Boolean)};})};
    const a=document.createElement('a');a.download='transformation-optics.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('mode').addEventListener('click',schedule);
  $('reset').onclick=()=>{
    $('ray').value=4;$('probe').value=75;$('ref').checked=false;sample();views(false);
    $('angle').click();$('warp').click();
  };
  new ResizeObserver(schedule).observe($('plots'));
  $('reset').click();
  if(location.hash==='#optics')$('lab').scrollIntoView();
  LabReplay.register('to',camera,()=>({spatial}),r=>{stop();views(r.spatial);sample();});
})();
