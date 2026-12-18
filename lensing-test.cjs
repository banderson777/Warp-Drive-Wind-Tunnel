'use strict';
const assert=require('node:assert/strict'),L=require('./dist/lensing');
const close=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e, a+' vs '+b);
const sun=L.solve(L.params('sun'),50000,0);
close(sun.limb/1000,1.751,.001);
close(L.solve(L.params('jupiter'),50000,0).limb,16.27,.02);
close(L.solve(L.params('earth'),50000,0).limb,.574,.002);
close((sun.opaque/sun.E)**2*1000,547.8,.2);
const star=L.solve(L.params('star'),50000,0);
close(star.E,38.478,.001);
const event=L.solve(star,50000,star.E);
close(event.mag,3/Math.sqrt(5));
close(event.images[0].angle/event.E,(1+Math.sqrt(5))/2);
close(event.delay,4.09895e-5,1e-8);
for(const key of Object.keys(L.presets)){
  for(const offset of [-13,0,7]){
    const m=L.solve(L.params(key),50000,offset);
    if(m.E)close(m.images[0].angle*m.images[1].angle,-(m.E**2),1e-7);
    for(const ray of L.bundle(m,2)){
      const source=L.map(m,...ray.image);
      assert.ok(source);
      source.forEach((v,i)=>close(v,ray.source[i],1e-7));
    }
  }
}
const occulted=L.solve({...L.params('jupiter'),distance:5.2},50000,13200);
assert.equal(occulted.images.some(v=>v.visible),false);
assert.equal(L.map(occulted,13200,0),null);
assert.deepEqual(L.map(L.solve(L.params('clear'),50000,0),0,0),[0,0]);
assert.throws(()=>L.solve(L.params('galactic'),100,1));
console.log('Lens angles, focal distance, delay, occultation and inverse bundle tests passed.');

const W=require('./dist/warp-optics');
for(const id of ['alcubierre','natario']){
  const p={model:id,width:.37,speed:0,radius:2.1};
  const flat=W.shoot(p,.2);
  close(flat.source,.2,1e-7);
  close(flat.time,12.4/Math.cos(.2),1e-6);
  p.speed=.65;
  const axis=W.shoot(p,0);
  close(axis.source,0);
  assert.ok(axis.time<12.4&&axis.drift<1e-5);
  const off=W.shoot(p,.15);
  close(off.source,-W.shoot(p,-.15).source,1e-6);
}
console.log('Backward warp ray flat limit and reflection symmetry passed.');
