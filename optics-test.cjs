'use strict';
const assert=require('node:assert/strict'),O=require('./dist/transformation');
function near(x,y,t=1e-8){assert.ok(Math.abs(x-y)<t,x+' vs '+y);}
for(const id of ['cloak','focus']){
  const p={id,core:.62,ratio:.24},{a,d,slope}=O.radii(p);
  near(O.transform(p,d,0)[0],a);near(O.transform(p,O.R,0)[0],O.R);
  near(O.material(p,0)[0],d/a);
  near(O.material(p,a)[0],slope*(d/a)**2);
  near(O.material(p,a)[1],1/slope);
  for(const b of [0,.32,.8,1.28]){
    const ray=O.trace(p,b);
    near(ray.path.at(-1)[1],b);near(ray.angle,0);
    near(O.trace({...p,ratio:1},b).length,2*O.X);
    const closest=Math.min(...ray.path.map(v=>Math.hypot(...v)));
    near(closest,O.transform(p,0,b)[1],.001);
  }
}
for(const b of [.16,.64,1.28]){
  const lens=O.trace({id:'lens',radius:1.35},b);
  assert.ok(lens.path.some(([x,y])=>Math.hypot(x-1.35,y)<1e-10));
  const slab={id:'negative',index:1,thickness:2.5};
  const [start,front,back,end]=O.trace(slab,b,true).path;
  const slope=(a,b)=>(a[1]-b[1])/(a[0]-b[0]);
  near(slope(front,back),-slope(start,front));
  near(slope(back,end),slope(start,front));
  near(back[0]-back[1]/slope(back,end),1.8);
  near(O.trace({...slab,id:'glass'},b,true).length,O.trace({id:'vacuum'},b,true).length);
}
const p={id:'tamm',beta:.5,coupling:1,width:.2};
for(const beta of [-.75,-.5,0,.5,.75]){
  const s={...p,beta};
  near(O.tamm(s,0,0).a,1-beta*beta);near(O.tamm(s,0,0).G,beta);
  near(O.tamm(s,15,0).a,1);near(O.tamm(s,15,0).G,0);
  const dr=1e-5,center=O.tamm(s,0,.97);
  for(const key of ['a','G'])near(center['d'+key],(O.tamm(s,0,.97+dr)[key]-O.tamm(s,0,.97-dr)[key])/(2*dr),1e-7);
  const ray=O.trace(s,.64),negative=O.trace(s,-.64),fine=O.trace(s,.64,false,.006);
  near(ray.angle,-negative.angle);near(ray.length,negative.length);
  near(ray.angle,fine.angle,.001);near(ray.length,fine.length,.0001);
  for(const path of O.solve({...s,width:.1},false).rays){
    assert.ok(path.drift<2e-6);assert.notEqual(path.boundary,'step limit');
    if(!beta){near(path.angle,0);near(path.length,6.4);}
  }
}
near(O.trace({...p,coupling:0},.64).angle,O.trace({...p,beta:-.5,coupling:0},.64).angle);
assert.ok(O.trace(p,.64).angle<0&&O.trace({...p,beta:-.5},.64).angle>0);
console.log('Radial tensors, identity limit, lens focus, signed refraction, Tamm derivatives, dispersion and refinement passed.');
