'use strict';
// LSIS Volume A v1 §§2.4–2.5. Timing fields use Table 22 widths.
// GRP1 is the simulator's payload layout. External frames remain opaque unless tagged.
const AFSCodec=(()=>{
 const T=typeof module==='object'?require('./afs-tables'):AFSTables;
 const bits=(n,k)=>Array.from({length:k},(_,i)=>Math.floor(n/2**(k-1-i))&1);
 const fromHex=s=>Array.from(s,c=>bits(parseInt(c,16),4)).flat();
 const hex=a=>Array.from({length:Math.ceil(a.length/4)},(_,i)=>parseInt(a.slice(i*4,i*4+4).join('').padEnd(4,'0'),2).toString(16)).join('').toUpperCase();
 const sync=fromHex('CC63F74536F49E04A'),magic=0x47525031;
 function crc(a){
  let reg=0;
  for(const bit of a){const fb=bit^(reg>>>23);reg=((reg<<1)&0xffffff)^(fb?0x864cfb:0);}
  return reg;
 }
 function sb1(v){
  const seq=bits(v,8),msb=v>>8;
  for(let i=0;i<43;i++)seq.push(seq[i]^seq[i+1]^seq[i+2]^seq[i+3]^seq[i+4]^seq[i+7]);
  return [msb,...seq.map(b=>b^msb)];
 }
 const headers=Array.from({length:512},(_,i)=>sb1(i));
 function matrix(n){
  const m=n===1200?T.sb2:T.sb3,z=n===1200?240:176,k=n===1200?1200:880;
  const edges=m.a.map((a,i)=>[...a,...m.b[i].map(j=>j+k)]);
  m.c.forEach((c,i)=>edges.push([...c,...m.d[i].map(j=>j+k),k+2*z+i]));
  return {m,n,z,k,edges};
 }
 const H=[matrix(1200),matrix(870)];
 const mul=(a,s)=>a.map(row=>row.reduce((p,i)=>p^s[i],0));
 function encode(data,h){
  const {m,n,k,z}=h;
  if(data.length!==n-24)throw Error('Incorrect subframe length.');
  const s=[...data,...bits(crc(data),24),...Array(k-n).fill(0)];
  const p1=mul(m.inverse,mul(m.a,s)),d=mul(m.d,p1),p2=mul(m.c,s).map((b,i)=>b^d[i]);
  return [...s.slice(z,n),...p1,...p2];
 }
 function decode(soft,h){
  // Layered normalized min-sum. A punctured parity check with a single unobserved
  // degree-one parity variable supplies no information, so those rows are omitted.
  const {n,z,k,edges}=h,belief=new Float64Array(k+n+z),messages=edges.map(row=>new Float64Array(row.length));
  belief.set(soft.slice(0,n-z),z);belief.fill(100,n,k);belief.set(soft.slice(n-z),k);
  let failed=0,it=0;
  for(;it<35;){
   it++;
   for(let j=0;j<edges.length;j++){
    const row=edges[j],msg=messages[j];
    let a=Infinity,b=Infinity,sign=1,idx=-1;
    for(let i=0;i<row.length;i++){
     const x=belief[row[i]]-msg[i],v=Math.abs(x);
     belief[row[i]]=x;if(x<0)sign=-sign;
     if(v<a){b=a;a=v;idx=i;}else if(v<b)b=v;
    }
    for(let i=0;i<row.length;i++){
     const t=row[i];
     msg[i]=sign*(belief[t]<0?-1:1)*.8*Math.min(i===idx?b:a,40);
     belief[t]+=msg[i];
    }
   }
   failed=0;
   for(const row of edges){let b=0;for(const x of row)b^=belief[x]<0;failed+=b;}
   if(!failed)break;
  }
  const word=Array.from(belief.slice(0,n),x=>+(x<0)),checksum=crc(word)===0;
  return {iterations:it,failed,crc:checksum,valid:!failed&&checksum,bits:word.slice(0,-24),crcHex:hex(word.slice(-24))};
 }
 function payload(v){
  const a=[];
  function put(x,len,signed=false){
   x=Math.round(x);
   const limit=2**(len-Number(signed));
   if(!Number.isSafeInteger(x)||x< (signed?-limit:0)||x>=limit)throw Error('GRP1 payload field out of range');
   a.push(...bits(x,len));
  }
  put(v.week,13);put(v.interval,9);put(magic,32);put(v.id,8);put(+v.healthy,1);
  for(const x of v.xyz)put(x*1000,38,true);
  for(const k of ['tx_ns','gravity_ns','motion_ns'])put(v[k]*1000,43,true);
  put(v.age_s,24);
  const pad=(a,n)=>a.concat(Array.from({length:n-a.length},(_,i)=>i%2));
  return [pad(a,1176),pad([...bits(1,6),...bits(v.id,8)],846),pad([...bits(2,6),...bits(v.id,8)],846)];
 }
 function unpack(a,toi){
  let p=0;
  function take(n,signed=false){
   let x=0;for(let i=0;i<n;i++)x=x*2+a[p++];
   return signed&&x>=2**(n-1)?x-2**n:x;
  }
  const week=take(13),interval=take(9);
  if(take(32)!==magic||interval>503)return null;
  const id=take(8),healthy=!!take(1),xyz=[0,1,2].map(()=>take(38,true)/1000);
  return {week,interval,toi,next_node_s:week*604800+interval*1200+toi*12,id,healthy,xyz,
    tx_ns:take(43,true)/1000,gravity_ns:take(43,true)/1000,motion_ns:take(43,true)/1000,age_s:take(24)};
 }
 function frame(v){
  const data=payload(v),a=data.flatMap((x,i)=>encode(x,H[+!!i]));
  return [...sync,...sb1(v.toi),...Array.from({length:5880},(_,i)=>a[(i%60)*98+Math.floor(i/60)])];
 }
 function read(input){
  if(input.length<6000||input.length>12000||!input.every(Number.isFinite))throw Error('Use 6,000–12,000 finite soft symbols.');
  let score=0,polarity=1,start=0;
  for(let i=0;i<=input.length-6000;i++){
   let c=0;for(let j=0;j<68;j++)c+=(input[i+j]<0?-1:1)*(1-2*sync[j]);
   if(Math.abs(c)>score){score=Math.abs(c);polarity=Math.sign(c);start=i;}
  }
  const base={start,polarity,syncErrors:(68-score)/2,locked:score>=44,blocks:[],message:null};
  if(!base.locked)return base;
  const s=Array.from(input.slice(start,start+6000),x=>Math.max(-24,Math.min(24,x*polarity)));
  let high=-Infinity,winner=0;
  headers.forEach((a,i)=>{let c=0;for(let j=0;j<52;j++)c+=s[68+j]*(1-2*a[j]);if(c>high){high=c;winner=i;}});
  base.fid=winner>>7;base.toi=winner&127;
  base.headerErrors=headers[winner].filter((b,i)=>b!==+(s[i+68]<0)).length;
  if(base.fid!==0||base.toi>99||base.headerErrors>10)return base;
  const raw=Array.from({length:5880},(_,i)=>s[120+(i%98)*60+Math.floor(i/98)]);
  base.blocks=[decode(raw.slice(0,2400),H[0]),decode(raw.slice(2400,4140),H[1]),decode(raw.slice(4140),H[1])];
  if(base.blocks[0].valid)base.message=unpack(base.blocks[0].bits,base.toi);
  return base;
 }
 function codes(i){
  return [fromHex(T.data[i-1]).slice(-2046),fromHex(T.pilot[i-1]).slice(-10230),fromHex(T.tertiary[i-1])].map(a=>a.map(x=>1-2*x));
 }
 return {sync,sb1,hex,crc,frame,read,codes};
})();
if(typeof module==='object')module.exports=AFSCodec;
