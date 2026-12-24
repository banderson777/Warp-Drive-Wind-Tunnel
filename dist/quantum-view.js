'use strict';
(()=>{
  const Q=QuantumLab,$=key=>document.getElementById('q-'+key),tau=Math.PI*2;
  const mint='#68e5d7',purple='#de88ff',amber='#ffc878',muted='#a3b7d3';
  const initial={yaw:.56,pitch:.42},camera={...initial};
  let spatial=false,frame=0,results;
  const fmt=n=>n===0?'0':Math.abs(n)<.001||Math.abs(n)>=1e5?n.toExponential(3):Number(n.toPrecision(5)).toString();
  const fields={
    gapNm:['Gap · nm',10,1000,1,100],areaCm2:['Area · cm²',.1,10,.1,1],
    depth:['Depth · J/m³',.001,.1,.001,.01],widthFs:['Width τ · fs',.2,4,.1,1],
    repayment:['Repayment factor',1,4,.05,1.5],delay:['Delay δ · τ',.5,4,.05,1],
    center:['Center t₀ / τ',-4,4,.1,0],window:['Window s / τ',-1,2,.05,0],
    radiusM:['Radius R · m',1,1000,1,100],width:['Wall scale w/R',.05,.5,.01,.2],speed:['Speed · c',0,2,.01,.1]
  };
  function keys(id){
    if(id==='vacuum')return [];
    if(Q.kind(id)==='wall')return ['radiusM','width','speed'];
    if(Q.kind(id)==='plate')return ['gapNm','areaCm2'];
    return ['depth','widthFs',...(id==='pair'?['repayment','delay']:[]),'center','window'];
  }
  function schedule(){
    if(!frame&&!$('lab').hidden)frame=requestAnimationFrame(render);
  }
  function turn(x,y){
    camera.yaw+=x;camera.pitch=Math.max(-1.5,Math.min(1.5,camera.pitch+y));schedule();
  }
  function makePanel(id){
    const box=document.createElement('fieldset'),legend=document.createElement('legend'),select=document.createElement('select');
    legend.textContent='Model '+id;select.setAttribute('aria-label',legend.textContent);
    for(const [key,name] of Object.entries(Q.names))select.add(new Option(name,key));
    box.append(legend,select);$('controls').append(box);
    const controls={};
    for(const [key,[title,min,max,step,value]] of Object.entries(fields)){
      const row=document.createElement('div'),label=document.createElement('label'),slider=document.createElement('input'),out=document.createElement('output');
      slider.id='q-'+id+'-'+key;slider.type='range';Object.assign(slider,{min,max,step,defaultValue:value});
      label.htmlFor=slider.id;label.textContent=title;label.append(out);row.append(label,slider);
      slider.oninput=schedule;box.append(row);controls[key]={slider,out,row};
    }
    function change(){
      const show=keys(select.value);
      for(const [key,c] of Object.entries(controls))c.row.hidden=!show.includes(key);
      schedule();
    }
    select.onchange=change;
    function set(key,overrides={}){
      select.value=key;
      for(const [name,c] of Object.entries(controls))c.slider.value=overrides[name]??c.slider.defaultValue;
      change();
    }
    const plot=document.createElement('section'),title=document.createElement('h3'),canvas=document.createElement('canvas'),data=document.createElement('div');
    plot.className='plot';canvas.tabIndex=0;data.className='sky-data';plot.append(title,canvas,data);$('plots').append(plot);
    let drag,cache,key;
    canvas.onpointerdown=e=>{
      if(spatial){
        canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
      }else if(Q.kind(select.value)==='pulse'){
        const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height;
        if(x<.12||x>.94||y<.55||y>.91)return;
        controls.center.slider.value=8*(x-.12)/.82-4;
        controls.window.slider.value=2-3*(y-.55)/.36;schedule();
      }
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag||!spatial)return;
      turn((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const d={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,-.1],ArrowDown:[0,.1]};
      if(!spatial||!Object.hasOwn(d,e.key))return;
      e.preventDefault();turn(...d[e.key]);
    };
    function update(){
      const p={id:select.value};
      for(const k of keys(p.id)){
        const {slider,out}=controls[k];
        p[k]=k==='window'?10**slider.valueAsNumber:slider.valueAsNumber;
        out.textContent=fmt(p[k]);
      }
      const next=JSON.stringify(p);
      if(next!==key){
        const result=Q.evaluate(p),kind=Q.kind(p.id);
        cache={p,result,kind};key=next;
        title.textContent=id+' · '+Q.names[p.id];
        const r=result;
        const rows=kind==='pulse'?[
          ['Density at t = 0',fmt(r.rho)+' J/m³'],['Weighted mean',fmt(r.avg)+' J/m³'],['QEI lower bound',fmt(-r.limit)+' J/m³'],
          ['Selected ratio',fmt(r.ratio)],['Largest scanned ratio',fmt(r.worst)],
          ['Worst (t₀, s)',r.where?fmt(r.where.centerFs)+', '+fmt(r.where.sFs)+' fs':'No negative average'],
          ['QEI scan',r.worst>1+1e-10?'Excluded by this test':'No violation found']
        ]:kind==='wall'?[
          ['Peak negative sample',fmt(r.rho)+' J/m³'],['Peak radius',!r.rho?'—':fmt(r.peakR*p.radiusM)+' m'],['Wall scale',fmt(p.width*p.radiusM)+' m'],
          ['Slice integral',fmt(r.energy)+' J'],['Formal equal-density gap',r.equalGap?fmt(r.equalGap)+' m':'—'],['Flat-space scalar QEI','Not applied']
        ]:[
          ['Vacuum density',fmt(r.rho)+' J/m³'],['Normal pressure',fmt(r.pressure)+' Pa'],['Tangential pressure',fmt(r.parallel)+' Pa'],
          ['Gap energy',p.id==='vacuum'?'—':fmt(r.energy)+' J'],['Normal force',p.id==='vacuum'?'—':fmt(r.force)+' N'],['Flat-space scalar QEI','Not applied']
        ];
        data.replaceChildren(...rows.map(([name,value])=>{
          const row=document.createElement('div'),label=document.createElement('span'),out=document.createElement('strong');
          label.textContent=name;out.textContent=value;row.append(label,out);return row;
        }));
      }
      canvas.setAttribute('aria-label',title.textContent+(spatial?' rotatable plot':' planar plot'));
      draw(canvas,cache);return cache;
    }
    return {set,update};
  }
  function draw(canvas,{p,result:r,kind}){
    const w=Math.max(520,Math.round(canvas.clientWidth*1.8)),h=Math.round(w/1.65);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    const ctx=canvas.getContext('2d');ctx.fillStyle='#070f1d';ctx.fillRect(0,0,w,h);
    ctx.font=Math.round(w*.024)+'px monospace';
    const proj=WarpView3D.project(w,h,5.8,camera);
    function line(points,stroke,width=1.5,fill){
      ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();
    }
    function text(label,x,y,color=muted,align='left'){
      ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(label,w*x,h*y);
    }
    const center=(label,y,color)=>text(label,.5,y,color,'center');
    if(kind==='plate'){
      const project=spatial?proj:([x,y])=>[w/2+x*h*.115,h/2-y*h*.115];
      const color=r.rho<0?purple:mint;
      if(p.id==='vacuum'){
        for(let i=-4;i<=4;i++){
          line([project([i,-2,0]),project([i,2,0])],'#243852');
          line([project([-4,i/2,0]),project([4,i/2,0])],'#243852');
        }
        center('⟨ρ⟩ = 0 · reference',.5,mint);
      }else{
        const d=.65+.5*Math.log10(p.gapNm/10);
        const point=(x,y,z)=>project([x,y,spatial?z:0]);
        const face=(y,z)=>[point(-3,y,z),point(3,y,z)];
        for(let i=1;i<19;i++){
          const y=-d+i*d/9;
          line(face(y,0),color+'35',3);
        }
        for(const side of [-1,1]){
          const y=side*d,edge=p.id==='mixed'&&side===1?amber:'#a0ceff';
          if(spatial){
            line([...face(y,-1.55),...face(y,1.55).reverse()],edge,2,edge+'32');
            for(let x=-3;x<=3;x++)line([point(x,y,-1.55),point(x,y,1.55)],edge+'70');
          }else line(face(y,0),edge,h*.029);
          for(const x of [-2,0,2]){
            const sign=side*Math.sign(r.pressure);
            const end=y+sign*.56;
            line([point(x,y,0),point(x,end,0)],color,3);
            line([point(x-.12,end-sign*.16,0),point(x,end,0),point(x+.12,end-sign*.16,0)],color,3);
          }
        }
        center('Gap '+p.gapNm+' nm · schematic',.083);
        center((r.rho<0?'Attraction':'Repulsion')+' · '+fmt(r.pressure)+' Pa',.94,color);
      }
    }else if(kind==='pulse'){
      const shade=v=>v>1?'#f69664':v>0?'#348797':'#1a314c';
      if(spatial){
        const surface=[];
        const at=(i,j)=>{
          const ratio=r.grid[j][i];
          return proj([(i-40)/10,Math.max(-1.7,Math.min(1.7,Math.log10(Math.max(1e-8,ratio))*.6)),(j-30)/12]);
        };
        for(let j=0;j<60;j+=2)for(let i=0;i<80;i+=2){
          const corners=[at(i,j),at(i+2,j),at(i+2,j+2),at(i,j+2)];
          surface.push({corners,color:shade(r.grid[j+1][i+1]),depth:corners.reduce((s,p)=>s+p[2],0)});
        }
        for(const f of surface.sort((a,b)=>a.depth-b.depth))line(f.corners,'#0b172950',1,f.color);
        line([[-4,0,-2.5],[4,0,-2.5],[4,0,2.5],[-4,0,2.5],[-4,0,-2.5]].map(proj),amber);
        const [x,y]=at(Math.round(40+p.center*10),Math.round((1+Math.log10(p.window))*20));
        ctx.beginPath();ctx.arc(x,y,5,0,tau);ctx.fillStyle='#fff';ctx.fill();
        center('Height · log₁₀ ratio (clipped)',.075);
        center('Center × log width · orange exceeds 1',.95,amber);
      }else{
        const x=u=>w*(.12+.82*(u+4)/8),y=v=>h*(.55+.36*(2-Math.log10(v))/3);
        const points=Array.from({length:241},(_,i)=>i/30-4);
        line([[x(-4),h*.25],[x(4),h*.25]],'#596b87');
        line(points.map(u=>[x(u),h*(.25-.052*Q.sample(p,u,0)/p.depth)]),purple,3);
        line(points.map(u=>[x(u),h*(.25-.12*Math.exp(-(((u-p.center)/p.window)**2)))]),mint,2);
        text('ρ(t)/D',.12,.08,purple);text('Window · unit peak',.94,.08,mint,'right');
        text('QEI ratio · orange > 1',.12,.495,amber);
        for(let j=0;j<=60;j++)for(let i=0;i<=80;i++){
          ctx.fillStyle=shade(r.grid[j][i]);ctx.fillRect(x((i-40)/10)-.005125*w,y(10**(j/20-1))-.003*h,.01025*w+1,.006*h+1);
        }
        const cx=x(p.center),cy=y(p.window);
        line([[cx,y(.1)],[cx,y(100)]],'#ffffffaa');line([[x(-4),cy],[x(4),cy]],'#ffffffaa');
        ctx.beginPath();ctx.arc(cx,cy,5,0,tau);ctx.fillStyle='#fff';ctx.fill();
        text('s/τ',.02,.5);text('100',.02,.58);text('0.1',.02,.91);
        text('−4τ',.12,.975);center('Sampling center',.975);text('+4τ',.94,.975,muted,'right');
      }
    }else{
      const shade=value=>{
        const k=r.rho?Math.min(1,Math.sqrt(Math.max(0,value/r.rho))):0;
        return 'rgb('+[7+223*k,15+109*k,29+226*k].map(Math.round).join(',')+')';
      };
      if(spatial){
        const dots=[];
        for(let i=0;i<=56;i++){
          const mu=i/28-1,rad=2.45*Math.sqrt(1-mu*mu),color=shade(r.at(r.peakR,mu));
          for(let j=0;j<72;j++)dots.push([...proj([2.45*mu,rad*Math.cos(j*tau/72),rad*Math.sin(j*tau/72)]),color]);
        }
        for(const [x,y,,color] of dots.sort((a,b)=>a[2]-b[2])){
          ctx.fillStyle=color;ctx.fillRect(x-2,y-2,w*.006,w*.006);
        }
      }else{
        const n=96,size=h*.75/n;
        for(let j=0;j<n;j++)for(let i=0;i<n;i++){
          const x=(i+.5-n/2)*3.6/n,y=(j+.5-n/2)*3.6/n,d=Math.hypot(x,y);
          ctx.fillStyle=shade(r.at(d,x/d));
          ctx.fillRect(w/2+(i-n/2)*size,h/2+(j-n/2)*size,size+1,size+1);
        }
        ctx.beginPath();ctx.arc(w/2,h/2,h*.75/3.6,0,tau);ctx.strokeStyle='#cce8ff55';ctx.stroke();
      }
      center(!r.rho?'Zero speed · no negative shell':spatial?'Sampled peak shell · r/R = '+fmt(r.peakR):'Meridional slice · circle at R',.08);
      center('0 → '+fmt(r.rho)+' J/m³ · √ scale',.946,purple);
    }
  }
  const panels=[makePanel('A'),makePanel('B')];
  function render(){
    frame=0;
    $('flat').setAttribute('aria-pressed',!spatial);$('space').setAttribute('aria-pressed',spatial);
    $('plots').classList.toggle('orbit',spatial);$('angle').hidden=!spatial;
    results=panels.map(p=>p.update());
    const pulse=results.some(p=>p.kind==='pulse'),wall=results.some(p=>p.kind==='wall');
    $('guide').textContent=spatial?'Drag either diagram or use arrow keys to rotate both. Each diagram has its own spatial scale.':
      pulse?'Click the sampling map to change center and width. Orange marks a bound violation, teal a negative mean within the bound, navy a nonnegative mean.':'Plate arrows show force direction. Purple indicates negative density, teal positive. Compare the numerical values in SI units.';
    const [a,b]=results.map(item=>item.result.rho);
    if(pulse){
      $('compare').textContent='The QEI tests time averages of the proposed scalar history only. No violation found means only that the scanned windows did not exclude it.';
    }else if(a&&b){
      const ratio=Math.max(Math.abs(a),Math.abs(b))/Math.min(Math.abs(a),Math.abs(b));
      $('compare').textContent='Density magnitude ratio · '+(Math.abs(a)>=Math.abs(b)?'A / B':'B / A')+' = '+fmt(ratio)+' ×. '+(a*b<0?'The signs are opposite.':'The signs match.');
    }else $('compare').textContent='At least one density is zero. A finite magnitude ratio is unavailable.';
    $('explain').textContent=wall?'Warp values are sampled geometric requirements. Matching one density cannot supply the required stresses, momentum flow or dynamics. The scalar QEI does not assess the warp wall.':
      pulse?'These trial histories are not constructed quantum states. Changing pulse timing can change the result even with positive total time integral.':'The plate energy is relative to empty space. A negative gap contribution alone does not imply a negative total mass or a usable warp source.';
  }
  function example(a,b,values={}){
    panels[0].set(a);panels[1].set(b,values);schedule();
  }
  $('gap').onclick=()=>example('plates','plates',{gapNm:50});
  $('mixed').onclick=()=>example('plates','mixed');
  $('test').onclick=()=>example('pulse','pair');
  $('wall').onclick=()=>example('plates','alcubierre');
  $('metrics').onclick=()=>example('alcubierre','natario');
  $('flat').onclick=()=>{spatial=false;schedule();};$('space').onclick=()=>{spatial=true;schedule();};
  $('angle').onclick=()=>{Object.assign(camera,initial);schedule();};
  $('reset').onclick=()=>{spatial=false;$('angle').click();$('wall').click();};
  $('save').onclick=()=>{
    if(frame){cancelAnimationFrame(frame);render();}
    const record={format:'quantum-vacuum-v1',units:'SI except named units and dimensionless controls',camera,spatial,
      grid:'QEI ratio rows j=0..60: s/τ=10^(j/20−1), columns i=0..80: t₀/τ=(i−40)/10',results};
    const a=document.createElement('a');a.download='quantum-comparison.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify(record)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('plots'));
  $('reset').click();
  if(location.hash==='#quantum')$('lab').scrollIntoView();
  LabReplay.register('q',camera,()=>({spatial}),r=>{spatial=r.spatial;schedule();});
})();
