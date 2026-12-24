'use strict';
(()=>{
  const A=AnalogLab,$=id=>document.getElementById('al-'+id),tau=2*Math.PI;
  const fmt=v=>v===0?'0':Math.abs(v)<.001?v.toExponential(3):String(Number(v.toPrecision(5)));
  const initial={yaw:.48,pitch:.44},camera={...initial};
  const fields={
    depth:['Inlet depth · mm',6,40,1,24],end:['Outlet depth · mm',6,40,1,8],
    span:['Width · mm',50,250,5,100],flow:['Flow · L/min',0,40,.5,24],
    volume:['Air volume · mL',150,1500,10,500],diameter:['Bore · mm',10,30,1,20],
    neck:['Neck · mm',15,100,1,40],correction:['End correction · radii',1,2,.05,1.5],
    quality:['Quality factor',2,30,1,10],tone:['Drive · Hz',30,800,1,185],
    inductance:['L · µH',100,1000,10,220],capacitance:['C · nF',1,100,1,10],
    freq:['Drive · kHz',2,500,.5,107.5],cells:['Cells',2,16,1,8],load:['Load · Ω',10,1000,1,150]
  };
  function keys(id){
    if(id==='tray')return ['depth','span','flow'];
    if(id==='ramp')return ['depth','end','span','flow'];
    if(id==='bottle')return ['volume','diameter','neck','correction','quality','tone'];
    return ['inductance','capacitance','freq','cells','load'];
  }
  const notes={
    water:['1 m clear trough, ruler, phone with slow motion and a flat paddle. For flow, use a recirculating teaching flume, graduated jug and timer.',
      'Start with still water. Mark a short distance across midchannel along the flow direction. Launch a small, broad pulse with a paddle spanning the width. Film from the side and divide signed displacement by elapsed time for the branch traveling against the water. Right is positive. Repeat before reflections return.',
      'For a current, measure discharge by timed collection and check depths at several positions. Use the transition model only for an approximately linear depth profile. Keep electronics dry. The model assumes long, small waves and a prescribed steady background. A predicted crossing need not occur in a real flume.',
      'https://arxiv.org/abs/2408.15629','Free surface flows and analog horizons'],
    sound:['Rigid narrow-neck bottle, measuring cup, ruler and phone with an audio spectrum app such as phyphox.',
      'Measure the remaining air volume below the neck, the inner bore and straight neck length. Blow gently across the rim and record the lowest strong resonance in Hz. Add a measured volume of water and repeat. Keep the neck clear. Use the drive slider to explore the modeled response.',
      'The air in the neck acts as a moving mass and the trapped air as a spring. The end correction and Q are approximate. Use a cavity much smaller than the wavelength. This is a resonator building block. A single bottle does not establish a metamaterial band gap.',
      'https://phys.unsw.edu.au/jw/Helmholtz.html','UNSW · Helmholtz resonance'],
    line:['Breadboard, one inductor and capacitor per cell, load resistor, sine generator and dual-channel oscilloscope with high-impedance probes.',
      'Repeat the indicated cell from left to right. Connect the load across the last node and common return. Use a small sine input, starting at 0.2 V peak to peak with no DC offset. Both probe grounds go to common return. Measure output and input peak-to-peak at the same frequency. Enter their ratio. Sweep across the edge and compare adjacent node phases.',
      'Use parts below self-resonance and measure actual L and C. The ideal lossless finite ladder includes reflections. The signed phase constant belongs to the infinite periodic line. Opposite phase and energy directions do not imply faster-than-light transport.',
      'https://www.ursi.org/proceedings/procGA02/papers/p2093.pdf','Left-handed transmission lines and filters']
  };
  const mint='#6ce8d5',gold='#ffc16b',iris='#bc9aff',dim='#9cb4d1',grid='#233b56';
  let spatial=false,frame=0,playing=false,start=0;
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function stop(){playing=false;$('play').textContent='Play';}
  function rotate(dx,dy){
    camera.yaw+=dx;camera.pitch=Math.max(-1.43,Math.min(1.43,camera.pitch+dy));schedule();
  }
  function element(tag,parent,text,cls){
    const e=document.createElement(tag);parent.append(e);
    if(text)e.textContent=text;
    if(cls)e.className=cls;
    return e;
  }
  function readouts(p,r){
    if(A.kind(p.id)==='water')return [
      ['Depth at midpoint',fmt(r.mid.h*1000)+' mm'],['Flow speed U',fmt(r.mid.u)+' m/s'],['Wave speed c',fmt(r.mid.c)+' m/s'],
      ['Froude number',fmt(r.mid.fr)],['With flow · U + c',fmt(r.mid.plus)+' m/s'],
      ['Critical depth',fmt(r.criticalMm)+' mm'],['U = c location',r.horizonM===null?'No isolated crossing':fmt(r.horizonM)+' m']];
    if(p.id==='bottle')return [['Effective neck',fmt(r.length*1000)+' mm'],['Wavelength at f₀',fmt(343/r.f0)+' m'],
      ['Relative neck speed',fmt(r.gain)],['Velocity phase',fmt(-r.lag*360/tau)+'°']];
    return [['Unit cell',p.id==='lh'?'Series C · shunt L':'Series L · shunt C'],
      ['Band edge',fmt(r.edge)+' kHz'],['Infinite line',r.k===null?'Stop band':'Pass band'],
      ['Forward energy · k',r.k===null?'Evanescent':fmt(r.k)+' rad/cell'],['Output phase',fmt(r.phase)+'°']];
  }
  const targetName={water:'Midpoint U − c',sound:'Resonance',line:'Output / input'};
  function panel(id){
    const form=element('fieldset',$('controls'));element('legend',form,'Model '+id);
    const select=element('select',form);select.setAttribute('aria-label','Experiment '+id);
    for(const [k,v] of Object.entries(A.names))select.add(new Option(v,k));
    const inputs={};
    for(const [key,[title,min,max,step,value]] of Object.entries(fields)){
      const row=element('div',form),label=element('label',row,title),out=element('output',label),slider=element('input',row);
      slider.type='range';slider.id='al-'+id+'-'+key;label.htmlFor=slider.id;
      Object.assign(slider,{min,max,step,defaultValue:value});slider.oninput=schedule;
      inputs[key]={row,out,slider};
    }
    function change(){
      for(const [name,c] of Object.entries(inputs))c.row.hidden=!keys(select.value).includes(name);
      schedule();
    }
    select.onchange=change;
    const plot=element('section',$('plots'),'','plot'),title=element('h3',plot),canvas=element('canvas',plot);
    canvas.tabIndex=0;
    const caption=element('p',plot,'','al-caption'),data=element('div',plot,'','sky-data');
    const details=element('details',plot);element('summary',details,'Equipment & procedure');
    const instructions=element('div',details);
    const trial=element('form',plot,'','al-trial'),label=element('label',trial),input=element('input',trial);
    input.id='al-'+id+'-trial';label.htmlFor=input.id;input.type='number';input.required=true;input.step='any';input.max=1e9;
    element('button',trial,'Record');const undo=element('button',trial,'Undo');undo.type='button';
    const report=element('div',trial);report.setAttribute('role','status');
    let key,cache,drag;
    const book=new Map();
    function show(){
      const {values,result}=cache,stats=A.stats(values,result.target);
      undo.disabled=!stats;
      report.textContent=stats?'n = '+stats.n+' · Mean '+fmt(stats.mean)+' · SD '+(stats.sd===null?'—':fmt(stats.sd))+' · Residual '+fmt(stats.residual)+' '+result.unit:'No readings for these settings';
    }
    trial.onsubmit=e=>{
      e.preventDefault();update();
      if(!input.checkValidity())return;
      cache.values.push(input.valueAsNumber);input.value='';show();
    };
    undo.onclick=()=>{update();cache.values.pop();show();};
    canvas.onpointerdown=e=>{
      if(!spatial)return;
      canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag||!spatial)return;
      rotate((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const d={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,-.12],ArrowDown:[0,.12]};
      if(!spatial||!Object.hasOwn(d,e.key))return;
      e.preventDefault();rotate(...d[e.key]);
    };
    function update(){
      const p={id:select.value},kind=A.kind(p.id);
      for(const k of keys(p.id)){
        const {slider,out}=inputs[k];p[k]=slider.valueAsNumber;out.textContent=fmt(p[k]);
      }
      const next=JSON.stringify(p);
      if(next!==key){
        key=next;
        const result=A.evaluate(p),values=book.get(key)??[];
        book.set(key,values);cache={p,kind,result,values};
        title.textContent=id+' · '+A.names[p.id];
        caption.textContent=kind==='water'?'Gold travels against the water, teal travels with it. Violet marks U = c.':kind==='sound'?'Teal shows the resonance curve or moving air plug. Gold marks the drive.':'Teal shows instantaneous voltage. Violet shows node amplitude. Each plot scales to its own peak.';
        data.replaceChildren();
        for(const [k,v] of [...readouts(p,result),[targetName[kind],fmt(result.target)+' '+result.unit]]){
          const row=element('div',data);element('span',row,k);element('strong',row,v);
        }
        const [parts,method,limits,url,link]=notes[kind];
        instructions.replaceChildren();element('p',instructions,parts);element('p',instructions,method);element('p',instructions,limits);
        element('a',instructions,link).href=url;
        label.textContent='Measured · '+targetName[kind]+' · '+result.unit;
        input.min=kind==='water'?-100:0;input.value='';show();
      }
      return cache;
    }
    function set(name,options={}){
      select.value=name;
      for(const [k,c] of Object.entries(inputs))c.slider.value=options[k]??c.slider.defaultValue;
      change();
    }
    function draw(t){
      const c=update();
      canvas.setAttribute('aria-label',title.textContent+(spatial?' rotatable apparatus':' 2D plot'));
      paint(canvas,c,t);
      return c;
    }
    function record(){
      const current=update();
      const trials=Array.from(book).filter(([,v])=>v.length).map(([str,values])=>{
        const p=JSON.parse(str),{target,unit}=A.evaluate(p);
        return {p,target,unit,values,stats:A.stats(values,target)};
      });
      return {id,...current,trials};
    }
    function readings(values){
      const current=update();
      if(values){current.values=values.slice();book.set(key,current.values);show();}
      return current.values;
    }
    return {draw,set,record,readings};
  }
  function paint(canvas,{p,kind,result:r},t){
    const w=Math.max(560,Math.round(canvas.clientWidth*1.7)),h=Math.round(w/1.65);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d'),project=WarpView3D.project(w,h,6,camera);
    ctx.fillStyle='#070f1d';ctx.fillRect(0,0,w,h);
    ctx.font=Math.round(.027*w)+'px monospace';ctx.lineJoin='round';
    const line=(points,color,weight=1.3,fill)=>{
      ctx.beginPath();
      for(const [x,y] of points)ctx.lineTo(x,y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=color;ctx.lineWidth=weight*w/800;ctx.stroke();
    };
    const seg=(pts,...args)=>line(pts.map(project),...args);
    const dot=([x,y],color,size=.006)=>{
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,size*w,0,tau);ctx.fill();
    };
    const text=(s,x,y,col=dim,align='center')=>{
      ctx.textAlign=align;ctx.fillStyle=col;ctx.fillText(s,x*w,y*h);
    };
    const X=u=>w*(.1+.8*u),Y=v=>h*(.84-.66*v);
    function axes(){
      for(let i=0;i<=8;i++)line([[X(i/8),Y(0)],[X(i/8),Y(1)]],grid);
      for(let i=0;i<=4;i++)line([[X(0),Y(i/4)],[X(1),Y(i/4)]],grid);
    }
    if(!spatial)axes();
    if(kind==='water'){
      if(!spatial){
        text('Time ↑ 0.5 s',.1,.103,dim,'left');text('Position · m',.9,.103,dim,'right');
        for(let i=0;i<=4;i++)text(String(i/4),.1+i*.2,.94);
        if(r.horizonM!==null)line([[X(r.horizonM),Y(0)],[X(r.horizonM),Y(1)]],iris,3);
        line([[X(0),Y(t)],[X(1),Y(t)]],'#95acc2',2);
      }else{
        const depth=x=>.04*(p.depth+(p.id==='tray'?0:(p.end-p.depth)*x));
        const cross=(x,y)=>[[8*x-4,y,-1.6],[8*x-4,y,1.6]];
        for(let i=0;i<21;i++){
          const x=i/20;
          seg(cross(x,-depth(x)),grid);
          seg(cross(x,0),'#295776');
        }
        for(const s of [-1.6,1.6])seg([[-4,0,s],[4,0,s],[4,-depth(1),s],[-4,-depth(0),s]],'#42698e',2,'#17436466');
        seg([...cross(0,0),...cross(1,0).reverse()],'#6394b7',1,'#1e67874d');
        if(r.horizonM!==null)seg(cross(r.horizonM,.05),iris,6);
        text('0.5 s window · depth exaggerated',.5,.09);
        text('Position along 1 m channel',.5,.95);
      }
      for(const {path,branch} of r.paths){
        const color=branch==='minus'?gold:mint,j=Math.round(200*t),x=path[j];
        if(!spatial){
          line(path.map((v,i)=>[X(v),Y(i/200)]),color+'aa',2);
          if(x!==undefined)dot([X(x),Y(t)],color);
        }else if(x!==undefined){
          const z=branch==='minus'?-1.5:.1;
          seg([[8*x-4,.09,z],[8*x-4,.09,z+1.4]],color,4);
          dot(project([8*x-4,.09,z+.7]),color);
        }
      }
    }else if(kind==='sound'){
      const v=r.gain*Math.cos(tau*t-r.lag);
      if(!spatial){
        line(r.spectrum.map((y,i)=>[X(i/300),Y(y)]),mint,4);
        const x=X(Math.log10(p.tone)/3);
        line([[x,Y(0)],[x,Y(r.gain)]],gold,3);dot([x,Y(r.gain)],gold,.009);
        line([[X(.93),Y(.5)],[X(.93),Y(.5+.44*v)]],iris,7);
        text('Neck speed / peak',.1,.103,dim,'left');text('f₀ '+fmt(r.f0)+' Hz',.9,.103,mint,'right');
        ['1','10','100','1k Hz'].forEach((s,i)=>text(s,.1+.8*i/3,.94));
        text('1',.06,.2);text('0',.06,.85);
      }else{
        const radius=1.6*Math.cbrt(p.volume/500),bore=p.diameter/44,neck=p.neck/60;
        const ring=(r,y,style,thick=2)=>seg(Array.from({length:65},(_,i)=>[r*Math.cos(i*tau/64),y,r*Math.sin(i*tau/64)]),style,thick);
        for(let j=0;j<12;j++){
          const point=(r,y)=>[r*Math.cos(j*tau/12),y,r*Math.sin(j*tau/12)];
          seg([point(radius,-2),point(radius,.65),point(bore,1),point(bore,1+neck)],'#416786',2);
        }
        for(let j=0;j<=8;j++)ring(radius,-2+j*2.65/8,'#5397ce88');
        ring(bore,1+neck,gold,4);ring(bore,1,'#99b9d9');
        for(let j=-2;j<=2;j++)ring(.87*bore,1+neck*(.5+.28*Math.sin(tau*t-r.lag)*r.gain+j*.065),mint,3);
        text('Neck air · exaggerated motion',.5,.08);text(fmt(p.volume)+' mL · '+p.tone+' Hz drive',.5,.94,gold);
      }
    }else{
      const max=Math.max(...r.nodes.map(v=>Math.hypot(...v)));
      const wave=r.nodes.map(([a,b])=>(a*Math.cos(tau*t)-b*Math.sin(tau*t))/max);
      const amp=r.nodes.map(v=>Math.hypot(...v)/max);
      if(!spatial){
        for(const sign of [-1,1])line(amp.map((v,i)=>[X(i/p.cells),Y(.5+sign*.47*v)]),iris,2);
        const points=wave.map((v,i)=>[X(i/p.cells),Y(.5+.47*v)]);
        line(points,mint,3);points.forEach(pt=>dot(pt,mint));
        text('V / peak',.1,.1,dim,'left');text(fmt(p.freq)+' kHz',.9,.1,gold,'right');
        text('Input',.1,.95);text('Cell index',.5,.95);text(String(p.cells),.9,.95);
      }else{
        const node=(i,y,z)=>[8*i/p.cells-4,y,z];
        for(const z of [-1,1])seg([node(0,-1,z),node(p.cells,-1,z)],'#597492',3);
        const points=wave.map((v,i)=>node(i,v*1.6,0));
        for(let i=0;i<=p.cells;i++){
          seg([node(i,-1,-1),node(i,-1,1)],grid,3);
          seg([node(i,0,0),points[i]],mint,4);
          dot(project(points[i]),mint,.008);
        }
        for(const sign of [-1,1])seg(amp.map((v,i)=>node(i,sign*v*1.6,0)),iris,2);
        seg(points,mint,3);
        text('Voltage by node · normalized',.5,.085);
        text((p.id==='lh'?'Series C · shunt L':'Series L · shunt C')+' · '+p.cells+' cells',.5,.95,gold);
      }
    }
  }
  const panels=[panel('A'),panel('B')];
  function render(now){
    frame=0;
    if($('lab').hidden){stop();return;}
    if(playing)$('time').value=(Math.max(0,now-start)%6000)/30;
    const t=$('time').valueAsNumber/200;
    $('progress').textContent=fmt(t*100)+'%';
    $('space').setAttribute('aria-pressed',spatial);$('flat').setAttribute('aria-pressed',!spatial);
    $('plots').classList.toggle('orbit',spatial);$('angle').hidden=!spatial;
    const [a,b]=panels.map(p=>p.draw(t));
    const guide=(spatial?'Drag either view or use arrow keys to rotate both. ':'')+'One replay covers half a second of water motion or one drive cycle per panel.';
    if($('guide').textContent!==guide)$('guide').textContent=guide;
    const summary=a.kind===b.kind?targetName[a.kind]+' · B minus A = '+fmt(b.result.target-a.result.target)+' '+a.result.unit+'.':
      'The panels measure different quantities. Compare each prediction with its own bench readings.';
    if($('summary').textContent!==summary)$('summary').textContent=summary;
    if(playing)schedule();
  }
  function pair(key,a,b){
    $(key).onclick=()=>{
      stop();$('time').value=100;
      panels[0].set(...a);panels[1].set(...b);
    };
  }
  pair('block',['tray'],['ramp']);
  pair('still',['tray',{depth:10,flow:0}],['tray',{depth:20,flow:0}]);
  pair('air',['bottle'],['bottle',{volume:250}]);
  pair('phase',['rh'],['lh']);
  pair('stop',['lh'],['lh',{freq:40}]);
  $('flat').onclick=()=>{spatial=false;schedule();};$('space').onclick=()=>{spatial=true;schedule();};
  $('angle').onclick=()=>{Object.assign(camera,initial);schedule();};
  $('play').onclick=()=>{
    if(playing){stop();return;}
    start=performance.now()-$('time').valueAsNumber*30;
    playing=true;$('play').textContent='Pause';schedule();
  };
  $('time').oninput=()=>{stop();schedule();};
  $('save').onclick=()=>{
    const record={format:'analog-lab-v1',camera,spatial,fraction:$('time').valueAsNumber/200,
      units:Object.fromEntries(Object.entries(fields).map(([k,[label]])=>[k,label])),
      panels:panels.map(p=>p.record())};
    const a=document.createElement('a');a.download='analog-lab.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('mode').addEventListener('click',schedule);
  $('reset').onclick=()=>{spatial=false;$('angle').click();$('block').click();};
  new ResizeObserver(schedule).observe($('plots'));
  $('reset').click();
  if(location.hash==='#analog')$('lab').scrollIntoView();
  LabReplay.register('al',camera,()=>({spatial,readings:panels.map(p=>p.readings())}),r=>{stop();spatial=r.spatial;panels.forEach((p,i)=>p.readings(r.readings[i]));schedule();});
})();
