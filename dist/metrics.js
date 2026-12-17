'use strict';
const MetricCases=(()=>{
  const flat=['-1','0','0','0','1','0','0','1','0','1'];
  function flow(X,Y='0',Z='0'){
    return ['-1+('+X+')^2+('+Y+')^2+('+Z+')^2',X,Y,Z,...flat.slice(4)];
  }
  const f='(1-smooth5((r-R)/w+0.5))';
  const a='exp(-((x/R)^2+(y/w)^2+(z/w)^2))';
  const k='(1-(1+v)*smooth5((t-x+2)/w)*smooth5((x+2)/w)*smooth5((2-x)/w)*smooth5((R^2-y^2-z^2)/(R*w)))';
  const mass='(C*R*(1-'+f+')/max(r,0.00001))';
  const b='('+mass+'/(1-'+mass+')/max(r^2,0.00000001))';
  const lapse='(1-C*R/max(R,r)*smooth5((r-R)/w)-C*(1-smooth5((r-R)/w)))';
  const d='sqrt((x-v*t)^2+y^2+z^2)';
  const pulse='smooth5((t+3)/2)*(1-smooth5((t-1)/2))';
  const bg='(1-'+f+')';
  const bh='sqrt(2*C/((x+2)^2+y^2+z^2)^1.5)';
  const m='C*exp(-3*H*t)';
  const sphere=['-1','0','0','0','1','0','0','x^2+R^2','0','(x^2+R^2)*cos(y)^2'];
  const list=[
    ['Lentz · potential flow','Bubble','2006.07125',
      'Illustration. β = ∇φ for φ = −v x exp(−x²/R² − (y²+z²)/w²). An analytic test potential, not the published source lattice or a plasma solution. Compare signs of the inferred density.',
      flow('-v*(1-2*(x/R)^2)*'+a,'2*v*x*y/w^2*'+a,'2*v*x*z/w^2*'+a)],
    ['Krasnikov · causal corridor','Corridor','gr-qc/9702049',
      'Published metric form with a teaching switch k. A front advances from x = −2 to +2. Increase t from −1 to 6. When k ≤ 0, constant-t slices cannot define Eulerian observers. Use the Lorentzian metric directly.',
      ['-1','(1-'+k+')/2','0','0',k,...flat.slice(5)],{t:4}],
    ['Fuchs · shifted matter shell','Bubble','2405.02709',
      'Approximation to the shell architecture. A smooth mass transition and prescribed lapse join a flat cavity to a Schwarzschild exterior. Only g₀₁ is shifted. The pressure solution and published energy bounds are not reproduced.',
      ['-'+lapse,'-v*'+f,'0','0','1+'+b+'*x^2',b+'*x*y',b+'*x*z','1+'+b+'*y^2',b+'*y*z','1+'+b+'*z^2'],{v:.03}],
    ['Formation and collapse','Bubble','gr-qc/0009013',
      'Prescribed time experiment. The shift follows x = vt and ramps up from t = −3 to −1, holds until +1, then fades by +3. This is a metric history, without a matter evolution law.',
      flow('-v*'+pulse+'*(1-smooth5(('+d+'-R)/w+0.5))')],
    ['Kinnersley · radiation exterior','Bubble','2606.22531',
      'Equation 2.1, exterior only. (t,x,y,z) = (retarded time u, radius, cos θ, azimuth). m = C exp(−3Hu), acceleration H. No matched shell interior. The retarded-time slices are null. Outgoing rays have constant u.',
      ['-1+2*'+m+'/x-2*H*x*y+H^2*x^2*(1-y^2)','-1','H*x^2','0','0','0','0','x^2/(1-y^2)','0','x^2*(1-y^2)'],{box:[.6,5,-.94,.94],H:.045}],
    ['De Sitter · expanding background','Environment','2502.13153',
      'A laboratory-frame Hubble flow blended with a constant axial flow at the origin. Set H = 0 for a flat exterior. This illustrative blend does not impose the paper’s special comoving trajectory. G includes the background vacuum contribution.',
      flow('-H*x*'+bg+'-v*'+f,'-H*y*'+bg,'-H*z*'+bg)],
    ['Schwarzschild · infalling flow','Environment','2311.06757',
      'A prescribed bubble blended into ingoing Painlevé–Gullstrand flow around x = −2, M = C. The curvature singularity is excised numerically. A snapshot cannot locate a global event horizon.',
      flow('(x+2)*'+bh+'*'+bg+'-v*'+f,'y*'+bh+'*'+bg,'z*'+bh+'*'+bg),{C:.38}],
    ['Morris–Thorne · two ends','Corridor','https://doi.org/10.1119/1.15620',
      'Ultrastatic throat in proper radial distance x. Radius = √(x²+R²), y = θ − π/2, z = azimuth. The throat lies at x = 0. Compare clock rate with the nonzero curvature and radial null contraction.',
      sphere,{box:[-4,4,-1.45,1.45]}],
    ['Conformal gravity · Bach probe','Experimental','1208.3706',
      'Gaussian axial shift with two field equations. The point probe compares the Einstein and Bach tensors. The map uses GR diagnostics. The Bach tensor has fourth derivatives and different dimensions. No coupling or matter model is assumed.',
      flow('-v*exp(-(r/R)^2)'),{bach:true}],
    ['Minkowski · custom tensor','Experimental','https://einsteintoolkit.org/',
      'Flat Cartesian control. Edit any of the ten components to define a new local chart. Use smooth expressions and keep one negative eigenvalue.',flat]
  ];
  return list.map(([name,group,url,note,formulas,options])=>({name,group,url:url.startsWith('https')?url:'https://arxiv.org/abs/'+url,note,formulas,box:[-4,4,-2.5,2.5],...options}));
})();
if(typeof module==='object') module.exports=MetricCases;
