'use strict';
const Development=(()=>{
  const {c,G}=typeof module==='object'?require('./quantum.js'):QuantumLab;
  const paths={
    gradient:{
      title:'Differential gravimetry',kind:'Instrument design',lab:'sky',
      aim:'Estimate the phase a pair of atom interferometers would see across a uniform gravity gradient.',
      fields:[['baseline','Sensor spacing · m',.01,10,.5],['gradient','Gradient · E',-10000,10000,3100],['time','Pulse spacing · s',.001,2,.1],['wave','Laser wavelength · nm',300,1600,780]],
      unit:'Differential phase · rad',formula:'Δφ ≈ (4π / λ) Γ L T², 1 E = 10⁻⁹ s⁻²',
      model:({baseline,gradient,time,wave})=>4*Math.PI/wave*gradient*baseline*time**2,
      plan:['Simulate two synchronized three-pulse accelerometers. Set the signed gradient along their baseline and use the vacuum wavelength for counterpropagating Raman beams.',
        'Subtract the phases in a common reference frame. Vary the spacing, repeat with reversed effective wavevector and record the sign convention.',
        'Check for a zero intercept and repeat at half the pulse spacing. The phase should fall by a factor of four. Track alignment, vibration and wavefront errors.'],
      limit:'The estimate assumes a constant gradient, instantaneous pulses and stationary baseline. A local gravity gradient alone cannot establish a warp geometry.'
    },
    clock:{
      title:'Optical clock comparison',kind:'Relativistic metrology',lab:'tunnel',
      aim:'Plan a vertical clock comparison and estimate the fractional frequency shift of the higher clock.',
      fields:[['height','Height difference · m',.001,1000,10],['g','Local acceleration · m/s²',.1,30,9.80665]],
      unit:'Fractional shift · Δν/ν',formula:'Δν/ν ≈ g Δh / c²',
      model:({height,g})=>g*height/c**2,
      plan:['Compare co-located frequency standards to estimate the initial offset. Record the reference frequency and stability versus averaging time.',
        'Use surveyed height differences and a common transfer link. Enter offset-corrected fractional shifts, then exchange the clocks to check for a bias.',
        'Compare the measured slope with g/c². Log tides, link drift, temperature and clock systematics before attributing any residual to gravity.'],
      limit:'Weak-field estimate with constant local acceleration. Precision work requires a geopotential model and uncertainty budget.'
    },
    flow:{
      title:'Water-wave horizon',kind:'Laboratory analogue',lab:'al',
      aim:'Locate the long-wave blocking threshold in a channel and check it against a measured upstream wave speed.',
      fields:[['speed','Flow speed · m/s',0,2,.4],['depth','Local depth · mm',5,500,20]],
      unit:'Upstream speed · m/s',formula:'vᵤ ≈ √(g h) − U, g = 9.80665 m/s²',
      model:({speed,depth})=>Math.sqrt(9.80665*depth/1000)-speed,
      plan:['Calibrate distance and frame rate in channel video. Measure depth locally and pick wavelengths much longer than the depth.',
        'Measure the current independently. Time a small counterpropagating wave packet between two marks and use positive speeds for upstream motion.',
        'Compare with still water. Look for a change of sign as flow increases, then repeat with different wavelengths to check dispersion.'],
      limit:'Zero marks a local long-wave threshold. A spatial crossing needs a varying background. This analogue reproduces wave kinematics without generating gravitational curvature.'
    },
    wall:{
      title:'Warp wall requirements',kind:'Theoretical feasibility',lab:'q',
      aim:'Estimate the Eulerian energy density at the equator of a prescribed Alcubierre bubble as its speed changes.',
      fields:[['beta','Speed · v/c',0,2,.5],['radius','Radius · m',1,10000,100],['width','Wall scale · w/R',.01,.5,.1]],
      unit:'Energy density · J/m³',formula:'ρ(R) = −c⁴ β² [f′(R)]² / (32πG)',
      model:({beta,radius,width})=>{
        // Normalized difference of tanh profiles, evaluated at r = R.
        const slope=-(Math.tanh(2/width)**2)/(2*radius*width*Math.tanh(1/width));
        return -(c**4)*(beta*slope)**2/(32*Math.PI*G);
      },
      plan:['Use f(r) = [tanh((r+R)/w) − tanh((r−R)/w)] / [2 tanh(R/w)]. Compare the analytic wall derivative with finite differences at the equator.',
        'Run an independent metric solver at several grid spacings. Convert geometric densities in m⁻² by c⁴/G and enter speed and SI density pairs.',
        'Check the static limit and quadratic speed dependence. Compare the sampled minimum in Quantum vacuum, which can occur away from r = R. Test null contractions separately.'],
      limit:'A local negative energy requirement is neither total energy nor an available source. A propulsion proposal would also need compatible stresses, dynamics, stability and causal control.'
    },
    lens:{
      title:'Critical light trajectories',kind:'Black holes & wormholes',lab:'wh',
      aim:'Benchmark the dividing line between returning and traversing rays in an Ellis wormhole, or between escaping and captured rays at a Schwarzschild black hole.',
      fields:[['scale','Throat or horizon radius · km',.01,100000,10],['geometry','Geometry',['Ellis wormhole','Schwarzschild black hole']]],
      unit:'Critical impact · km',formula:'Ellis b꜀ = a   ·   Schwarzschild b꜀ = (3√3 / 2) rₛ',
      model:({scale,geometry})=>geometry===0?scale:3*Math.sqrt(3)*scale/2,
      plan:['Use an uncharged, nonrotating black hole or a symmetric Ellis throat. Set the length unit by the horizon radius 2M or throat radius a.',
        'Bracket the transition using rays on either side. Bisect the interval until integration error becomes comparable to the change in impact parameter.',
        'Convert your impact parameters to km and compare across scales. Repeat with smaller integration steps and record unresolved near-critical trajectories.'],
      limit:'These are conserved impact parameters for idealized geometries. A dark image region alone cannot identify the object or establish traversability.'
    }
  };
  function defaults(path){
    return Object.fromEntries(paths[path].fields.map(([key,,min,,v])=>[key,Array.isArray(min)?0:v]));
  }
  function analyze(run){
    if(run?.version!==1||typeof run.path!=='string'||!Object.hasOwn(paths,run.path)||typeof run.data!=='string'||run.data.length>16000)throw Error('Invalid development experiment.');
    const {path,params,data}=run,p=paths[path],[[x,xName,min,max]]=p.fields;
    for(const [key,name,lo,hi] of p.fields){
      const v=params?.[key];
      if(!Number.isFinite(v)||(Array.isArray(lo)?!Number.isInteger(v)||!lo[v]:v<lo||v>hi))
        throw Error('Check '+name+(Array.isArray(lo)?'.':' ('+lo+' to '+hi+').'));
    }
    const rows=data.trim()?data.trim().split(/\r?\n/):[];
    if(/^x\s*,\s*y$/i.test(rows[0]))rows.shift();
    if(rows.length>400)throw Error('Use up to 400 pairs.');
    const observed=rows.map((row,i)=>{
      const values=row.split(',').map(v=>v.trim());
      const [a,b]=values.map(Number);
      if(values.length!==2||!values.every(v=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v))||
         !Number.isFinite(a)||!Number.isFinite(b)||a<min||a>max||Math.abs(b)>1e100)
        throw Error('Check pair '+(i+1)+'. Use two numbers with x between '+min+' and '+max+'.');
      const y=p.model({...params,[x]:a});
      return [a,y,b,b-y];
    });
    const end=Math.max(params[x]*1.5,min*2,...observed.map(r=>r[0]));
    const sweep=Array.from({length:101},(_,i)=>{
      const a=min+(Math.min(max,end||max)-min)*i/100;
      return [a,p.model({...params,[x]:a})];
    });
    return {format:'development-analysis-v1',run,title:p.title,formula:p.formula,limit:p.limit,
      parameters:p.fields.map(([k,name,lo])=>[name,Array.isArray(lo)?lo[params[k]]:params[k]]),
      columns:[xName,'Predicted '+p.unit,'Observed '+p.unit,'Observed − predicted'],
      selected:[params[x],p.model(params)],sweep,observed,
      rms:observed.length?Math.hypot(...observed.map(r=>r[3]))/Math.sqrt(observed.length):null};
  }
  return {paths,defaults,analyze};
})();
if(typeof module==='object')module.exports=Development;
