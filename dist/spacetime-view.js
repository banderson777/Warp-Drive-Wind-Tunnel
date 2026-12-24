'use strict';
(()=>{
  const S=SpacetimeMedia,$=id=>document.getElementById('st-'+id);
  const {N,M,T,X}=S,initial={yaw:.45,pitch:.65},camera={...initial};
  const teal='#65ecde',pink='#ed92dd',gold='#ffcb73',blue='#83c2ff',dim='#aabfda';
  let spatial=false,layer='D',frame=0,playing=false,start=0;
  const fmt=v=>Math.abs(v)<1e-11?'0':Math.abs(v)<.001?v.toExponential(3):String(Number(v.toPrecision(5)));
  const fields={
    high:['High index',1.5,2.1,.01,2],at:['Switch time',.5,3.5,.05,2],
    duration:['Duration',.1,2.5,.025,.5],period:['Period',.6,1.8,.005,.875],
    duty:['High fraction',.1,.9,.01,.57],speed:['Pattern speed / c',.3,.85,.01,.58],
    width:['Width',.65,1.6,.05,.85],spacing:['Spacing',3,6,.1,4]
  };
  function keys(id){
    if(id==='uniform')return [];
    if(S.moving(id))return ['high','speed',id==='grating'?'spacing':'width'];
    if(id==='crystal')return ['high','period','duty'];
    return id==='slab'?['high','at','duration']:['high','at'];
  }
  const sources={
    interface:['https://www.nature.com/articles/s41567-023-01975-y','Moussa et al. · time reflection'],
    crystal:['https://arxiv.org/abs/2404.04899','Asgari et al. · photonic time crystals'],
    grating:['https://arxiv.org/abs/1907.08421','Galiffi et al. · luminal metamaterials'],
    horizon:['https://arxiv.org/abs/0711.4796','Philbin et al. · fiber-optical horizons']
  };
  const notes={
    uniform:'Reference plane wave with n = 1.5 and relative permeability 1. No energy is supplied by a modulation.',
    step:'The electric permittivity changes everywhere at one instant. D and B stay continuous. The wavenumber stays fixed and the impedance change generates a backward component.',
    matched:'The permittivity and permeability vary together to keep impedance fixed. The frequency changes without a backward component.',
    slab:'Two changes in permittivity return the medium to its initial state. The delay determines whether the backward components reinforce or cancel.',
    crystal:'A repeating pair of index levels starts at t = 0. The half-trace of the period matrix tests for a momentum gap at this input wavelength. Growth is the infinite periodic amplitude exponent per unit time.',
    front:'A moving tanh step slows right-going waves. The crossing is where their local speed equals the front speed. A constant impedance isolates propagation along one characteristic family.',
    pulse:'A moving squared-sech index bump has a converging rear and diverging front when the pattern speed lies between the two limiting wave speeds. Real fiber horizons depend on dispersion.',
    grating:'A cosine pattern travels to the right. In the speed-matching regime, different parts of the modulation compress and stretch waves. Only crossings within the plotted interval are counted.'
  };
  function element(tag,parent,text,cls){
    const el=document.createElement(tag);parent.append(el);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function schedule(){if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);}
  function stop(){playing=false;$('play').textContent='Play';}
  function turn(dx,dy){
    camera.yaw+=dx;camera.pitch=Math.max(-1.5,Math.min(1.5,camera.pitch+dy));schedule();
  }
  function panel(id){
    const box=element('fieldset',$('controls'));element('legend',box,'Medium '+id);
    const select=element('select',box);select.setAttribute('aria-label','Medium '+id);
    for(const [key,title] of Object.entries(S.names))select.add(new Option(title,key));
    const controls={};
    for(const [key,[name,min,max,step,value]] of Object.entries(fields)){
      const row=element('div',box),label=element('label',row,name),out=element('output',label),slider=element('input',row);
      slider.type='range';slider.id='st-'+id+'-'+key;label.htmlFor=slider.id;
      Object.assign(slider,{min,max,step,defaultValue:value});slider.oninput=schedule;
      controls[key]={row,out,slider};
    }
    function change(){
      const visible=keys(select.value);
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
    const canvas=element('canvas',plot),slice=element('canvas',plot,'','st-chart');
    const caption=element('div',plot,'','st-caption'),data=element('div',plot,'','sky-data');
    const details=element('details',plot);element('summary',details,'Model & research');
    const note=element('p',details),link=element('a',details);
    const background=document.createElement('canvas');
    let drag,cache,key,last,previous;
    canvas.tabIndex=0;slice.setAttribute('aria-label','Current time slice '+id);
    function pick(e,target){
      const rect=target.getBoundingClientRect();
      $('x').value=N*((e.clientX-rect.left)/rect.width-.09)/.87;
      if(target===canvas){
        stop();$('time').value=M*(.9-(e.clientY-rect.top)/rect.height)/.82;
      }
      schedule();
    }
    slice.onclick=e=>pick(e,slice);
    canvas.onpointerdown=e=>{
      if(!spatial){pick(e,canvas);return;}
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
    function update(){
      const p={id:select.value};
      for(const k of keys(p.id)){
        const {slider,out}=controls[k];p[k]=slider.valueAsNumber;
        if(out.textContent!==fmt(p[k]))out.textContent=fmt(p[k]);
      }
      const next=JSON.stringify(p);
      if(next!==key){
        cache={p,...S.solve(p)};key=next;
        title.textContent=id+' · '+S.names[p.id];
        const [url,citation]=sources[p.id==='grating'||p.id==='crystal'?p.id:S.moving(p.id)?'horizon':'interface'];
        note.textContent=notes[p.id];link.textContent=citation;link.href=url;
      }
      return cache;
    }
    function draw(i,j){
      const c=update(),{p,rows,horizons,band}=c,row=rows[j],s=row.state;
      const state=[key,spatial,layer,camera.yaw,camera.pitch,canvas.clientWidth,$('marks').checked].join('|');
      if(last!==state){
        canvas.setAttribute('aria-label',title.textContent+(spatial?' rotatable surface':' position versus time')+' · '+layer);
        drawBase(background,canvas.clientWidth,c);last=state;
      }
      drawCursor(canvas,background,slice,c,i,j);
      const detail=[key,i,j,layer].join('|');
      if(detail!==previous){
        previous=detail;
        caption.textContent='At x = '+fmt(S.position(i))+'   ·   D = '+fmt(row.D[i])+'   ·   n = '+fmt(row.index[i]);
        const list=[['Local wave speed',fmt(1/row.index[i])+' c']];
        if(s){
          list.push(['Forward |D+|',fmt(s.plus)],['Backward |D−|',fmt(s.minus)],['Frequency / initial',fmt(s.frequency)],['Mean energy / initial',fmt(s.energy)]);
          if(band)list.push(['Floquet half-trace',fmt(band.halfTrace)],['Amplitude growth rate',fmt(band.growth)],['Momentum gap',band.growth?'Inside gap':'No exponential growth']);
        }else{
          const x=S.position(i),m=S.characteristic(p,x,row.t,.05);
          const seen=horizons.filter(h=>Math.abs(h.q+p.speed*(row.t-T/2))<=X);
          list.push(['Local speed − pattern',fmt(1/m.n-p.speed)+' c'],['Wavenumber / launch',fmt(m.J)],['Frequency / launch',fmt(m.frequency)],
            ['Crossings in slice',String(seen.length)],['Crossing x',seen.map(h=>fmt(h.q+p.speed*(row.t-T/2))).join(', ')||'—']);
        }
        list.push(['Peak sampled |D| · all t',fmt(c.peak)]);
        data.replaceChildren();
        for(const [k,v] of list){
          const r=element('div',data);element('span',r,k);element('strong',r,v);
        }
      }
      return row;
    }
    return {set,draw,update};
  }
  // Each panel uses the same bounded field scale. Raw samples are exported.
  const height=v=>layer==='D'?v/(1+Math.abs(v)):(v-1.5)/.6;
  function color(v){
    const z=height(v),base=[9,20,39],to=z<0?[244,128,220]:[69,243,213];
    const a=Math.min(1,Math.abs(z)*(layer==='D'?1.42:1));
    return base.map((b,i)=>Math.round(b+a*(to[i]-b)));
  }
  function tools(canvas,w,h){
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');ctx.fillStyle='#060e1c';ctx.fillRect(0,0,w,h);
    ctx.font=Math.round(w*.027)+'px monospace';ctx.lineJoin='round';
    const project=WarpView3D.project(w,h,5.6,camera);
    const x=i=>w*(.09+.87*i/N),y=j=>h*(.9-.82*j/M);
    function point(i,j,v){
      return spatial?project([S.position(i),height(v)*1.35,2.65-5.3*j/M]):[x(i),y(j)];
    }
    function line(pts,stroke,width=1.5,fill){
      ctx.beginPath();for(const [a,b] of pts)ctx.lineTo(a,b);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=stroke;ctx.lineWidth=w*width/800;ctx.stroke();
    }
    function dot([a,b]){
      ctx.beginPath();ctx.arc(a,b,w*.009,0,2*Math.PI);ctx.fillStyle=gold;ctx.fill();
      ctx.strokeStyle='#040d1e';ctx.lineWidth=2;ctx.stroke();
    }
    function text(s,u,v,align='center',col=dim){
      ctx.textAlign=align;ctx.lineWidth=w*.006;ctx.strokeStyle='#060e1c';ctx.strokeText(s,w*u,h*v);
      ctx.fillStyle=col;ctx.fillText(s,w*u,h*v);
    }
    return {ctx,x,y,line,point,dot,text};
  }
  function drawBase(canvas,size,c){
    const w=Math.max(560,Math.round(size*1.65)),h=Math.round(w/1.55);
    const {ctx,x,y,line,point,text}=tools(canvas,w,h);
    const value=(i,j)=>c.rows[j][layer][i];
    // Render piecewise-constant index intervals at exact switch times, even for short duty cycles.
    const stepped=layer==='index'&&!S.moving(c.p.id);
    const bands=stepped?[[0,S.n0],...c.switches,[T,0]]:[];
    const rgb=v=>'rgb('+color(v).join(',')+')';
    if(!spatial){
      if(stepped){
        for(let a=1;a<bands.length;a++){
          const y1=y(M*bands[a][0]/T),y0=y(M*bands[a-1][0]/T);
          ctx.fillStyle=rgb(bands[a-1][1]);ctx.fillRect(x(0),y1,x(N)-x(0),y0-y1);
        }
      }else{
        const tile=document.createElement('canvas');tile.width=N+1;tile.height=M+1;
        const off=tile.getContext('2d'),img=off.createImageData(N+1,M+1);
        for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
          const idx=4*((M-j)*(N+1)+i);
          img.data.set(color(value(i,j)),idx);img.data[idx+3]=255;
        }
        off.putImageData(img,0,0);
        ctx.drawImage(tile,x(-.5),y(M+.5),w*.87*(N+1)/N,h*.82*(M+1)/M);
      }
      for(let i=0;i<=N;i+=N/4){
        line([[x(i),y(0)],[x(i),y(M)]],'#91b8d430');
        text(String(S.position(i)),x(i)/w,.966);
      }
      for(let j=0;j<=M;j+=M/3){
        line([[x(0),y(j)],[x(N),y(j)]],'#91b8d430');
        text(String(S.time(j)),.055,y(j)/h+.014);
      }
      text('t',.05,.045);text('x',.84,.966);
    }else{
      const faces=[];
      const at=(i,j)=>point(i,j,value(i,j));
      function face(pts,fill){
        faces.push({pts,z:pts.reduce((a,b)=>a+b[2],0),fill});
      }
      if(stepped){
        for(let a=1;a<bands.length;a++){
          const [t,n]=bands[a-1],end=bands[a][0];
          if(t>=end)continue;
          const j=M*t/T,l=M*end/T;
          for(let i=0;i<N;i+=4){
            face([point(i,j,n),point(i+4,j,n),point(i+4,l,n),point(i,l,n)],rgb(n));
          }
        }
      }else{
        for(let j=0;j<M;j+=2)for(let i=0;i<N;i+=4){
          face([at(i,j),at(i+4,j),at(i+4,j+2),at(i,j+2)],rgb(value(i+2,j+1)));
        }
      }
      for(const f of faces.sort((a,b)=>a.z-b.z))line(f.pts,'#5584a975',.8,f.fill);
      text('x × time · height '+(layer==='D'?'D / (1 + |D|)':'(n − 1.5) / 0.6'),.05,.075,'left');
      for(const j of [0,M]){
        const [a,b]=at(0,j);text('t='+S.time(j),a/w,b/h);
      }
    }
    if($('marks').checked){
      ctx.setLineDash([7,5]);
      for(const [t,n] of c.switches){
        const j=t/T*M;
        line(Array.from({length:N+1},(_,i)=>point(i,j,stepped?n:value(i,Math.round(j)))),gold,2);
      }
      for(const {q,type} of c.horizons){
        ctx.setLineDash(type==='converging'?[]:[8,5]);
        const pts=[];
        for(let j=0;j<=M;j++){
          const i=N*(.5+(q+c.p.speed*(S.time(j)-T/2))/(2*X));
          if(i>=0&&i<=N)pts.push(point(i,j,value(Math.round(i),j)));
        }
        line(pts,type==='converging'?gold:blue,3.5);
      }
      ctx.setLineDash([]);
    }
    if(!spatial&&layer!=='D')text('n = 1.5 to 2.1',.95,.05,'right');
    if(layer==='D'&&!spatial){text('−D',.81,.05,'left',pink);text('+D',.95,.05,'right',teal);}
    if(c.maxJ>5)text('Fine fringes may be unresolved',.5,.985,'center',gold);
  }
  function drawCursor(canvas,background,slice,c,i,j){
    const w=background.width,h=background.height;
    const {ctx,point,line,dot}=tools(canvas,w,h),values=c.rows[j][layer];
    ctx.drawImage(background,0,0);
    const path=values.map((v,k)=>point(k,j,v));
    line(path,'#ffffffc9',2);dot(path[i]);
    const g=tools(slice,w,Math.round(w/5.2)),y=v=>slice.height*(layer==='D' ? .52-.43*height(v):.88-.76*height(v));
    g.line([[g.x(0),y(layer==='D'?0:1.5)],[g.x(N),y(layer==='D'?0:1.5)]],'#43536a');
    g.line(values.map((v,k)=>[g.x(k),y(v)]),teal,2.8);g.dot([g.x(i),y(values[i])]);
    g.text(layer==='D'?'D':'n',.045,.55);
  }
  const panels=[panel('A'),panel('B')];
  function render(now){
    frame=0;
    if($('lab').hidden){stop();return;}
    if(playing)$('time').value=Math.max(0,now-start)%9000/9000*M;
    const i=$('x').valueAsNumber,j=$('time').valueAsNumber;
    $('position').textContent=fmt(S.position(i));$('t').textContent='t = '+fmt(S.time(j));
    const [a,b]=panels.map(p=>p.draw(i,j));
    const summary='B minus A at the probe · ΔD = '+fmt(b.D[i]-a.D[i])+' · Δn = '+fmt(b.index[i]-a.index[i]);
    if($('summary').textContent!==summary)$('summary').textContent=summary;
    if(playing)schedule();
  }
  function view(is3d,field){
    spatial=is3d;layer=field;
    for(const [key,on] of Object.entries({flat:!spatial,space:spatial,field:layer==='D',index:layer==='index'}))$(key).setAttribute('aria-pressed',on);
    $('plots').classList.toggle('orbit',spatial);$('angle').hidden=!spatial;
    $('guide').textContent=(spatial?'Drag either surface or use arrow keys to rotate both. ':'Click either map to sample position and time. ')+
      (field==='D'?'Teal is positive, pink negative. The slice uses D / (1 + |D|).':'Dark to teal spans n = 1.5 to 2.1.');
    schedule();
  }
  function pair(key,a,b,field='D'){
    $(key).onclick=()=>{
      stop();$('time').value=80;view(spatial,field);
      panels[0].set(...a);panels[1].set(...b);
    };
  }
  pair('pair',['pulse',{speed:.42}],['pulse']);
  pair('jump',['step'],['matched']);
  pair('slab',['slab'],['slab',{duration:1}]);
  pair('band',['crystal',{period:1.25}],['crystal']);
  pair('grating',['grating',{speed:.35}],['grating']);
  pair('front',['front'],['pulse'],'index');
  $('flat').onclick=()=>view(false,layer);$('space').onclick=()=>view(true,layer);
  $('index').onclick=()=>view(spatial,'index');$('field').onclick=()=>view(spatial,'D');
  $('angle').onclick=()=>{Object.assign(camera,initial);schedule();};
  $('play').onclick=()=>{
    if(playing){stop();return;}
    start=performance.now()-$('time').valueAsNumber/M*9000;playing=true;$('play').textContent='Pause';schedule();
  };
  $('time').oninput=()=>{stop();schedule();};
  $('marks').onchange=$('x').oninput=schedule;
  $('save').onclick=()=>{
    const record={format:'spacetime-media-v1',camera,spatial,layer,marks:$('marks').checked,
      units:'x in initial wavelengths, t in initial wavelengths / c, speed in c, D in incident amplitude, B in incident D times vacuum impedance',
      positions:Array.from({length:N+1},(_,i)=>S.position(i)),time:S.time($('time').valueAsNumber),probeX:S.position($('x').valueAsNumber),
      panels:panels.map(p=>p.update())};
    const a=document.createElement('a');a.download='spacetime-media.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('mode').addEventListener('click',schedule);
  $('reset').onclick=()=>{
    $('x').value=N/2;$('marks').checked=true;spatial=false;$('angle').click();$('pair').click();
  };
  new ResizeObserver(schedule).observe($('plots'));
  $('reset').click();
  if(location.hash==='#spacetime')$('lab').scrollIntoView();
  LabReplay.register('st',camera,()=>({spatial,layer}),r=>{stop();view(r.spatial,r.layer);});
})();
