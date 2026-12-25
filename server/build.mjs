import fs from 'node:fs';
import index from '../dist/afs-spice-index.js';
const kernels=['art002_rec_260402_260410_jsc_bet_revf.bsp','art002_rec_260402_260410_jsc_bet_revf_gapfill.bsp',...index.lro,...Object.keys(index.grail)];
import {gzipSync} from 'node:zlib';
// One self-contained Worker. Allowlist public assets, never repository files.
const atlas=JSON.parse(fs.readFileSync('dist/corridor-atlas.json'));
const region=JSON.parse(fs.readFileSync('dist/polar-region.json'));
const corridorFiles=[...Object.values(region.tiles),...Object.values(atlas.images),...Object.values(atlas.terrain),...Object.values(atlas.preview||{})].map(({id,size})=>({id,size}));
const assets={};
const types={py:'text/plain',js:'text/javascript',html:'text/html',css:'text/css',csv:'text/csv',json:'application/json'};
for(const filename of fs.readdirSync('dist',{recursive:true})){
  const name=filename.replaceAll('\\','/');
  if(name!=='afs-stability.py'&&name!=='afs-sync.py'&&name!=='afs-cable.py'&&name!=='afs-sdr.py'&&!/^(?:(?:benchmarks|noise)\/)?[\w.-]+\.(html|css|js|csv|json)$/.test(name))continue;
  let bytes=fs.readFileSync('dist/'+name);
  if(name==='index.html')bytes=Buffer.from(bytes.toString().replace('<head>','<head>\n<meta name="research-server" content="1">'));
  assets['/'+name]=[types[name.split('.').at(-1)],gzipSync(bytes).toString('base64')];
}
fs.mkdirSync('dist/server',{recursive:true});
if(fs.existsSync('.openai/hosting.json')){
  fs.mkdirSync('dist/.openai',{recursive:true});
  fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
}
fs.writeFileSync('dist/server/index.js',fs.readFileSync('server/worker.mjs','utf8')+'\nconst multidayFiles='+JSON.stringify(['multiday','joint-orbits','segmented','adaptive'].flatMap(name=>JSON.parse(fs.readFileSync('dist/'+name+'.json','utf8')).files))+';\nconst surveyData='+fs.readFileSync('dist/grail-manifest.json','utf8')+';\nconst flightFiles='+fs.readFileSync('server/flight.json','utf8')+';\nconst corridorFiles='+JSON.stringify(corridorFiles)+';\nconst polarReferences='+fs.readFileSync('dist/polar-reference.json','utf8')+';\nconst polarCatalog='+fs.readFileSync('server/polar.json','utf8')+';\nconst kernelNames='+JSON.stringify(kernels)+';\nconst assets='+JSON.stringify(assets)+';\n');
console.log('Built research Worker with',Object.keys(assets).length,'assets.');
