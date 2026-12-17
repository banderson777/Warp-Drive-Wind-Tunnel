'use strict';
const TensorLab=(()=>{
  const eq=typeof module==='object'?require('./equations.js'):WarpEquations;
  const I=[0,1,2,3], vec=f=>I.map(i=>f(i)), mat=f=>vec(i=>vec(j=>f(i,j)));
  const sum=f=>f(0)+f(1)+f(2)+f(3);
  const pairs=I.flatMap(i=>I.slice(i).map(j=>[i,j]));
  const names=['t','x','y','z','r','v','R','w','C','H'];
  function compile(expressions,p){
    if(expressions.length!==10) throw Error('Provide ten components.');
    const functions=expressions.map((s,i)=>{
      try{return eq.compile(s,names);}
      catch(e){throw Error('g'+pairs[i].join('')+' · '+e.message);}
    });
    return q=>{
      const [t,x,y,z]=q, args=[t,x,y,z,Math.hypot(x,y,z),p.v,p.R,p.w,p.C,p.H];
      const g=mat(()=>0);
      functions.forEach((f,k)=>{
        const [i,j]=pairs[k],value=f(args);
        if(!Number.isFinite(value)) throw Error('Nonfinite metric component.');
        g[i][j]=g[j][i]=value;
      });
      return g;
    };
  }
  // Symmetric elimination with a basis rotation for null coordinate axes.
  function inverse(g){
    const a=g.map(row=>row.slice());
    let negatives=0;
    for(const i of I){
      if(Math.abs(a[i][i])<1e-12){
        const k=I.find(j=>j>i && Math.abs(a[i][j])>1e-12);
        if(k===undefined) throw Error('Singular metric.');
        const sign=a[k][k]*a[i][k]<0?-1:1;
        a[i]=a[i].map((v,j)=>v+sign*a[k][j]);
        for(const row of a) row[i]+=sign*row[k];
        // This transformed copy is used only to determine inertia.
      }
      const d=a[i][i];
      if(!Number.isFinite(d)||Math.abs(d)<1e-12) throw Error('Ill-conditioned metric.');
      if(d<0) negatives++;
      for(let j=i+1;j<4;j++){
        const m=a[j][i]/d;
        for(let k=i+1;k<4;k++) a[j][k]-=m*a[i][k];
      }
    }
    if(negatives!==1) throw Error('Expected Lorentzian signature (−+++).');
    const b=g.map((row,i)=>row.concat(vec(j=>+(i===j))));
    for(const i of I){
      let k=i;
      for(let j=i+1;j<4;j++) if(Math.abs(b[j][i])>Math.abs(b[k][i])) k=j;
      [b[i],b[k]]=[b[k],b[i]];
      const d=b[i][i];
      if(Math.abs(d)<1e-12) throw Error('Singular metric.');
      b[i]=b[i].map(x=>x/d);
      for(const j of I) if(i!==j){
        const m=b[j][i];
        for(let l=0;l<8;l++) b[j][l]-=m*b[i][l];
      }
    }
    return b.map(row=>row.slice(4));
  }
  const move=(q,i,h)=>vec(j=>q[j]+(i===j?h:0));
  function connection(metric,q,h){
    const g=metric(q), u=inverse(g);
    const d=vec(i=>{
      const a=metric(move(q,i,h)),b=metric(move(q,i,-h));
      return mat((j,k)=>(a[j][k]-b[j][k])/(2*h));
    });
    const A=vec(i=>mat((j,k)=>sum(l=>u[i][l]*(d[j][l][k]+d[k][l][j]-d[l][j][k]))/2));
    return {g,u,A};
  }
  function curvature(metric,q,h=.001){
    const {g,u,A}=connection(metric,q,h);
    const d=vec(i=>{
      const a=connection(metric,move(q,i,h),h).A,b=connection(metric,move(q,i,-h),h).A;
      return vec(j=>mat((k,l)=>(a[j][k][l]-b[j][k][l])/(2*h)));
    });
    // R^a_bcd
    const R=vec(a=>vec(b=>mat((c,e)=>d[c][a][e][b]-d[e][a][c][b]+
      sum(k=>A[a][c][k]*A[k][e][b]-A[a][e][k]*A[k][c][b]))));
    const ric=mat((i,j)=>sum(k=>R[k][i][k][j]));
    const scalar=sum(i=>sum(j=>u[i][j]*ric[i][j]));
    const G=mat((i,j)=>ric[i][j]-scalar*g[i][j]/2);
    const P=mat((i,j)=>(ric[i][j]-scalar*g[i][j]/6)/2);
    const rho=u[0][0]<0?-sum(i=>sum(j=>u[i][0]*u[j][0]*G[i][j]))/(8*Math.PI*u[0][0]):null;
    return {g,u,A,R,ric,G,P,scalar,rho};
  }
  function invariants(m){
    const {g,u,R,P}=m;
    const tensor=f=>vec(i=>vec(j=>mat((k,l)=>f(i,j,k,l))));
    const lower=tensor((i,j,k,l)=>sum(a=>g[i][a]*R[a][j][k][l]));
    const W=tensor((i,j,k,l)=>lower[i][j][k][l]-g[i][k]*P[j][l]+g[i][l]*P[j][k]+g[j][k]*P[i][l]-g[j][l]*P[i][k]);
    function norm(T){
      let a=T;
      for(const axis of I) a=tensor((...idx)=>{
        const i=idx[axis];
        return sum(j=>{idx[axis]=j;return u[i][j]*a[idx[0]][idx[1]][idx[2]][idx[3]];});
      });
      return sum(i=>sum(j=>sum(k=>sum(l=>T[i][j][k][l]*a[i][j][k][l]))));
    }
    return {K:norm(lower),W2:norm(W),W};
  }
  // B_ab = ∇^c(∇_c P_ab − ∇_a P_cb) + P^cd W_acbd
  function bach(metric,q,h=.015){
    const cache=new Map();
    function at(p){
      const key=p.map(x=>x.toFixed(10)).join();
      if(!cache.has(key)) cache.set(key,curvature(metric,p,h));
      return cache.get(key);
    }
    function cotton(p){
      const {A,P}=at(p);
      const d=vec(i=>{
        const a=at(move(p,i,h)).P,b=at(move(p,i,-h)).P;
        return mat((j,k)=>(a[j][k]-b[j][k])/(2*h)-sum(l=>A[l][i][j]*P[l][k]+A[l][i][k]*P[j][l]));
      });
      return vec(i=>mat((j,k)=>d[i][j][k]-d[j][i][k]));
    }
    const {A,u,P}=at(q),{W}=invariants(at(q)),C=cotton(q);
    const d=vec(i=>{
      const a=cotton(move(q,i,h)),b=cotton(move(q,i,-h));
      return vec(j=>mat((k,l)=>(a[j][k][l]-b[j][k][l])/(2*h)-
        sum(n=>A[n][i][j]*C[n][k][l]+A[n][i][k]*C[j][n][l]+A[n][i][l]*C[j][k][n])));
    });
    return mat((i,j)=>sum(k=>sum(l=>u[k][l]*d[k][l][i][j]+
      W[i][k][j][l]*sum(a=>sum(b=>u[k][a]*u[l][b]*P[a][b])))));
  }
  const dot=(g,a,b)=>sum(i=>sum(j=>g[i][j]*a[i]*b[j]));
  function step(metric,state,dt){
    function rhs(s){
      const v=s.slice(4),{A}=connection(metric,s.slice(0,4),.0005);
      return v.concat(vec(i=>-sum(j=>sum(k=>A[i][j][k]*v[j]*v[k]))));
    }
    const add=(d,w)=>state.map((x,i)=>x+w*dt*d[i]);
    const a=rhs(state),b=rhs(add(a,.5)),c=rhs(add(b,.5)),d=rhs(add(c,1));
    return add(a.map((v,i)=>(v+2*b[i]+2*c[i]+d[i])/6),1);
  }
  function observer(m){
    const {g,R,G}=m;
    if(g[0][0]>=0) return null;
    const u=[1/Math.sqrt(-g[0][0]),0,0,0],axes=[];
    for(let i=1;i<4;i++){
      let e=vec(j=>+(j===i));
      for(const a of [u,...axes]){
        const c=dot(g,e,a)/dot(g,a,a);
        e=vec(j=>e[j]-c*a[j]);
      }
      const norm=Math.sqrt(dot(g,e,e));
      axes.push(e.map(x=>x/norm));
    }
    const k=vec(i=>u[i]+axes[0][i]);
    // Relative acceleration operator −R^a_bcd v^b e^c v^d
    const tidal=(v,basis)=>basis.map(a=>basis.map(e=>
      -sum(i=>sum(j=>sum(l=>sum(n=>sum(o=>a[i]*g[i][j]*R[j][l][n][o]*v[l]*e[n]*v[o])))))));
    let nullMin=Infinity,weakMin=dot(G,u,u);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){
      const length=Math.hypot(i,j,l);
      if(!length)continue;
      const n=vec(a=>(i*axes[0][a]+j*axes[1][a]+l*axes[2][a])/length);
      const ray=vec(a=>u[a]+n[a]),particle=vec(a=>1.25*(u[a]+.6*n[a]));
      nullMin=Math.min(nullMin,dot(G,ray,ray));
      weakMin=Math.min(weakMin,dot(G,particle,particle));
    }
    return {u,axes,k,tidal:tidal(u,axes),optical:tidal(k,axes.slice(1)),
      nullMin:nullMin/(8*Math.PI),weakMin:weakMin/(8*Math.PI)};
  }
  return {observer,compile,inverse,connection,curvature,invariants,bach,step,dot,pairs};
})();
if(typeof module==='object') module.exports=TensorLab;
