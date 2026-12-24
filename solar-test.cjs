'use strict';
const S=require('./dist/solar'),O=require('./dist/orbits'),A=require('./dist/astronomy.browser.min');
const assert=require('node:assert/strict');
const s={...S.defaults(),ms:Date.UTC(2024,3,8,18)};
const {norm,sub,scale,add}=O,near=(a,b,t)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b);
assert.equal(S.planets.length,8);
assert.equal(S.names.filter(n=>S.bodies[n].id).length,27);
for(const bad of [{active:[]},{active:['Sun','Sun']},{a:'Moon'},{b:'unknown'},{origin:'constructor'},{follow:6},{xyz:[NaN,1,0]}])
  assert.throws(()=>S.validate({...s,...bad}));
for(const ms of [O.min,s.ms,Date.UTC(2050,3,7),O.max]){
  const pos=S.positions(ms);
  for(const body of Object.values(S.bodies)){
    const p=pos[body.name];assert.ok(p.every(Number.isFinite));
    if(body.parent)assert.ok(norm(sub(p,pos[body.parent]))>S.bodies[body.parent].r);
  }
}
const m=S.calc(s);
const solo=S.names.map(n=>S.field({active:[n]},m.pos,m.p));
near(norm(sub(m.g,solo.reduce((v,t)=>add(v,t.g),[0,0,0]))),0,1e-16);
const noSun=S.calc({...s,active:s.active.filter(n=>n!=='Sun')});
assert.deepEqual(noSun.pos,m.pos);
near(norm(sub(sub(m.g,noSun.g),solo[0].g)),0,1e-16);
near(m.phi-noSun.phi,solo[0].phi,1e-5);
for(const [a,b] of [['Sun','Earth'],['Earth','Moon'],['Jupiter','Europa'],['Mars','Phobos'],['Neptune','Triton'],['Pluto','Charon']]){
  const p=S.geometry({a,b,ms:s.ms},m.pos);
  const major=S.bodies[a].gm,minor=S.bodies[b].gm,t=A.MakeTime(new Date(s.ms));
  const one={x:0,y:0,z:0,vx:0,vy:0,vz:0,t},two={...one,x:1,vy:1};
  for(let k=0;k<5;k++){
    const expected=A.LagrangePointFast(k+1,one,major,two,minor);
    const actual=scale(sub(p.points[k],p.a),1/p.d);
    near(S.dot(actual,p.u),expected.x,1e-10);
    near(S.dot(actual,p.v),expected.y,1e-10);
    near(S.dot(actual,p.w),0,1e-10);
  }
}
// Held-out Horizons state vectors at 2024-04-08 18:00 UTC.
const reference=require('./research/moon-check.json');
for(const name of Object.keys(reference)){
  const p=sub(m.pos[name],m.pos[S.bodies[name].parent]),truth=reference[name];
  assert.ok(norm(sub(p,truth))/norm(truth)<.01,name);
}
console.log('Solar source isolation, satellite positions and 30 independent Lagrange point comparisons passed.');
