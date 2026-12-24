'use strict';
(()=>{
  const S=StrongField,$=id=>document.getElementById('bh-'+id);
  const presets={'Schwarzschild':[0,0],Kerr:[.9,0],'Reissner–Nordström':[0,.85],'Kerr–Newman':[.75,.5]};
  const camera={yaw:1.05,pitch:.48};
  let spatial=false,frame=0,results=[];
  const tau=2*Math.PI;
  function schedule(){
    if(!$('lab').hidden&&!frame)frame=requestAnimationFrame(render);
  }
  function turn(x,y){
    camera.yaw+=x;camera.pitch=Math.max(-1.45,Math.min(1.45,camera.pitch+y));schedule();
  }
  function panel(id){
    const node=document.createElement('fieldset'),select=document.createElement('select');
    const legend=document.createElement('legend');
    legend.textContent='Geometry '+id;select.setAttribute('aria-label',legend.textContent);
    for(const name of Object.keys(presets))select.add(new Option(name,name));
    node.append(legend,select);
    function control(name,key,min){
      const label=document.createElement('label'),output=document.createElement('output'),input=document.createElement('input');
      input.type='range';input.min=min;input.max=.99;input.step=.01;
      input.id='bh-'+id+'-'+key;label.htmlFor=input.id;
      label.textContent=name;label.append(output);
      const row=document.createElement('div');row.append(label,input);node.append(row);
      return {input,row,output};
    }
    const a=control('Spin a','spin',-.99),q=control('Charge Q','charge',0);
    function constrain(changed){
      const other=changed===a?q:a;
      const limit=Math.floor(100*Math.sqrt(.9999-changed.input.valueAsNumber**2))/100;
      const val=other.input.valueAsNumber;
      if(Math.abs(val)>limit)other.input.value=Math.sign(val)*limit;
      if(!a.input.valueAsNumber&&!q.input.valueAsNumber)select.title='Schwarzschild limit';
      else select.title='';
      for(const c of [a,q])c.output.textContent=c.input.valueAsNumber.toFixed(2);
      schedule();
    }
    a.input.oninput=()=>constrain(a);q.input.oninput=()=>constrain(q);
    function set(name){
      select.value=name;
      const [spin,charge]=presets[name];
      a.input.value=spin;q.input.value=charge;
      a.row.hidden=!spin;q.row.hidden=!charge;
      constrain(a);
    }
    select.onchange=()=>set(select.value);
    $('controls').append(node);
    const plot=document.createElement('section'),canvas=document.createElement('canvas');
    const title=document.createElement('h3'),data=document.createElement('div');
    plot.className='plot';canvas.tabIndex=0;data.className='sky-data';
    plot.append(title,canvas,data);$('plots').append(plot);
    let drag;
    canvas.onpointerdown=e=>{
      if(!spatial){
        const rect=canvas.getBoundingClientRect();
        $('x').value=(e.clientX-rect.left-rect.width/2)*13/rect.height;
        $('y').value=(rect.top+rect.height/2-e.clientY)*13/rect.height;
        schedule();return;
      }
      drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);
    };
    canvas.onlostpointercapture=()=>{drag=null;};
    canvas.onpointermove=e=>{
      if(!drag)return;
      turn((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.009);
      drag=[e.clientX,e.clientY];
    };
    canvas.onkeydown=e=>{
      const d={ArrowUp:[0,-.1],ArrowDown:[0,.1],ArrowLeft:[-.1,0],ArrowRight:[.1,0]};
      if(!Object.hasOwn(d,e.key))return;
      e.preventDefault();
      const [dx,dy]=d[e.key];
      if(spatial)turn(dx,dy);
      else{$('x').value=$('x').valueAsNumber+dx;$('y').value=$('y').valueAsNumber-dy;schedule();}
    };
    return {id,select,set,canvas,title,data,hole:()=>S.hole(a.input.valueAsNumber,q.input.valueAsNumber)};
  }
  const panels=[panel('A'),panel('B')];
  function draw(p,m,x,y){
    const {canvas}=p,w=canvas.width=Math.max(420,Math.round(canvas.clientWidth*1.75)),h=canvas.height=Math.round(w/1.65);
    const ctx=canvas.getContext('2d');
    function line(points,color,width=1,fill){
      ctx.beginPath();
      for(const [u,v] of points)ctx.lineTo(u,v);
      if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();}
      ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    const {hole,edge,selected,rays}=m;
    const scale=h/13;
    ctx.fillStyle='#070f20';ctx.fillRect(0,0,w,h);
    ctx.font=Math.max(12,h*.037)+'px monospace';
    if(!spatial){
      const screen=([u,v])=>[w/2+u*scale,h/2-v*scale];
      for(let i=-10;i<=10;i++){
        const color=i===0?'#8ba8df99':'#647ba538';
        line([screen([i,-7]),screen([i,7])],color);
        line([screen([-11,i]),screen([11,i])],color);
      }
      ctx.shadowBlur=18;ctx.shadowColor='#53d6d8';
      line(edge.map(screen),'#80f6ea',2,'#010307');
      ctx.shadowBlur=0;
      for(let i=-8;i<=8;i+=2){
        ctx.fillStyle='#b9c9e4';ctx.fillText(String(i),w/2+i*scale-4,h-9);
      }
      ctx.fillText('α',w-25,h-9);ctx.fillText('β',12,22);
      const [u,v]=screen([x,y]);
      ctx.strokeStyle='#ffb260';ctx.lineWidth=2;ctx.beginPath();ctx.arc(u,v,7,0,tau);ctx.stroke();
      line([[u-12,v],[u+12,v]],'#ffb260',2);line([[u,v-12],[u,v+12]],'#ffb260',2);
      return;
    }
    // Orthographic plot of the exterior. Hide path segments behind the horizon.
    const cy=Math.cos(camera.yaw),sy=Math.sin(camera.yaw),cp=Math.cos(camera.pitch),sp=Math.sin(camera.pitch);
    const unit=h/22;
    function project([X,Y,Z]){
      const z=cy*Z-sy*X;
      return [w/2+unit*(cy*X+sy*Z),h/2-unit*(cp*Y-sp*z),sp*Y+cp*z];
    }
    const radius=unit*hole.horizon;
    ctx.fillStyle='#010207';ctx.strokeStyle='#659bbf';
    ctx.beginPath();ctx.arc(w/2,h/2,radius,0,tau);ctx.fill();ctx.stroke();
    function curve(path,color,width){
      ctx.beginPath();let start=true;
      for(const point of path){
        const [u,v,d]=project(point);
        if(d<0&&Math.hypot(u-w/2,v-h/2)<radius){start=true;continue;}
        if(start)ctx.moveTo(u,v);else ctx.lineTo(u,v);
        start=false;
      }
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
    }
    if(hole.a){
      ctx.setLineDash([4,3]);
      for(let j=0;j<10;j++){
        const phi=tau*j/10;
        curve(Array.from({length:65},(_,k)=>{
          const a=k*Math.PI/64,r=1+Math.sqrt(1-hole.q**2-hole.a**2*Math.cos(a)**2);
          return [r*Math.sin(a)*Math.cos(phi),r*Math.cos(a),r*Math.sin(a)*Math.sin(phi)];
        }),'#c48cff',1.5);
      }
      ctx.setLineDash([]);
    }
    for(const ray of rays)curve(ray.path,ray.capture?'#e0a1fd88':'#62dfd8aa',1.6);
    curve(selected.path,'#ffb25c',3);
    ctx.fillStyle='#ffc986';ctx.fillText('Selected · '+selected.stop,12,22);
  }
  function render(){
    frame=0;
    const x=$('x').valueAsNumber,y=$('y').valueAsNumber,bundle=$('rays').checked;
    $('ox').textContent=x.toFixed(2);$('oy').textContent=y.toFixed(2);
    $('plots').classList.toggle('orbit',spatial);
    $('title').textContent=spatial?'Photon paths':'Capture shadows';
    $('flat').setAttribute('aria-pressed',!spatial);$('space').setAttribute('aria-pressed',spatial);
    $('angle').hidden=!spatial;$('rays').parentElement.hidden=!spatial;
    $('guide').textContent=spatial?'Drag or use arrow keys to orbit both diagrams. Orange marks your ray, teal escapes and violet is captured.':'Click either plot to test the same impact coordinates on both sides. Arrow keys move the marker.';
    results=panels.map(p=>{
      const hole=p.hole(),key=JSON.stringify([hole,x,y,bundle]);
      if(key!==p.key){
        const edge=S.boundary(hole),selected=S.ray(hole,x,y);
        const rays=bundle?[-7,-6,-5,-4,-3,-2,2,3,4,5,6,7].map((u,i)=>S.ray(hole,u,i%2?1.5:-1.5)):[];
        p.result={hole,edge,selected,rays};p.key=key;
      }
      const m=p.result;
      p.title.textContent=p.id+' · '+p.select.value;
      p.canvas.setAttribute('aria-label',p.title.textContent+' · '+$('title').textContent);
      draw(p,m,x,y);
      const rows=[['Selected ray',m.selected.capture?'Captured':'Escapes'],['Horizon radius',hole.horizon.toFixed(4)+' M'],
        ['Equatorial stationary limit',hole.ergo.toFixed(4)+' M'],['Horizon Ωₕ',hole.omega.toFixed(5)+' / M'],
        ['Shadow α extrema',m.edge[128][0].toFixed(3)+' to '+m.edge[0][0].toFixed(3)],
        ['Integration stop',m.selected.stop],['Max. potential residual',m.selected.error.toExponential(2)]];
      p.data.replaceChildren(...rows.map(([label,value])=>{
        const row=document.createElement('div'),name=document.createElement('span'),v=document.createElement('strong');
        name.textContent=label;v.textContent=value;row.append(name,v);return row;
      }));
      return m;
    });
  }
  function reset(){
    panels[0].set('Schwarzschild');panels[1].set('Kerr');
    $('x').value=-4;$('y').value=0;$('rays').checked=true;spatial=false;
    $('angle').click();
  }
  $('angle').onclick=()=>{Object.assign(camera,{yaw:1.05,pitch:.48});schedule();};
  $('reset').onclick=reset;
  $('flat').onclick=()=>{spatial=false;schedule();};$('space').onclick=()=>{spatial=true;schedule();};
  for(const k of ['x','y','rays'])$(k).oninput=schedule;
  $('save').onclick=()=>{
    if(frame){cancelAnimationFrame(frame);render();}
    const a=document.createElement('a');
    a.download='black-hole-comparison.json';
    a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'black-hole-comparison-v1',units:'M=1',camera,spatial,results})],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  $('mode').addEventListener('click',schedule);
  new ResizeObserver(schedule).observe($('plots'));
  reset();
  if(location.hash==='#black-holes')$('lab').scrollIntoView();
  LabReplay.register('bh',camera,()=>({spatial}),r=>{spatial=r.spatial;schedule();});
})();
