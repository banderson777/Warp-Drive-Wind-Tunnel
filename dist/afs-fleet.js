'use strict';
const AFSFleet=(()=>{
 const names={capstone:'CAPSTONE',orion1:'Artemis I · Orion',orion2:'Artemis II · Orion',p1:'ARTEMIS P1',p2:'ARTEMIS P2',lro:'LRO',grailA:'GRAIL A',grailB:'GRAIL B'};
 const ids={capstone:-1176,orion1:-1023,orion2:-24,p1:-192,p2:-193,lro:-85,grailA:-177,grailB:-181};
 const pass=[['2022-11-16','2022-12-12'],['2026-04-02','2026-04-11']],grail=[['2012-03-02','2012-12-17']];
 const windows={capstone:[['2022-11-16','2023-01-17'],pass[1]],orion1:[['2022-11-20','2022-12-07']],orion2:[['2026-04-05','2026-04-09']],
  p1:pass,p2:pass,lro:[['2010-01-02','2026-09-14']],grailA:grail,grailB:grail};
 const missions={
  first:{start:'2022-11-23',hours:72,keys:['capstone','orion1','p1','p2','lro']},
  second:{start:'2026-04-06',hours:48,keys:['capstone','orion2','p1','p2','lro']},
  early:{start:'2012-04-01',hours:72,keys:['lro','grailA','grailB']}
 };
 function coverage(keys){
  let ranges=[['2000-01-01','2100-01-01']];
  for(const k of keys)ranges=ranges.flatMap(([a,b])=>windows[k].map(([c,d])=>[a<c?c:a,b<d?b:d]).filter(([lo,hi])=>lo<hi));
  return keys.length?ranges:[];
 }
 function validate(p){
  const keys=p.fleet;
  if(!Array.isArray(keys)||!keys.length||keys.length>5||!keys.every(k=>typeof k==='string'&&Object.hasOwn(names,k))||new Set(keys).size!==keys.length)
   throw Error('Select one to five distinct spacecraft.');
  if(p.count<keys.length)throw Error('Increase total satellites to include the selected spacecraft.');
  const ranges=coverage(keys);
  if(!ranges.some(([a,b])=>p.utc>=Date.parse(a)&&p.utc+p.hours*3600000<=Date.parse(b)))
   throw Error(ranges.length?'Choose a mission window shared by all selected spacecraft.':'These spacecraft do not share a flight window. Choose another combination.');
  if(p.spiceCache==='week'&&(!keys.every(k=>['grailA','grailB','lro'].includes(k))||p.utc<Date.UTC(2012,3,1)||p.utc+p.hours*3600000>Date.UTC(2012,3,8)))throw Error('Invalid backup selection.');
 }
 return {names,ids,missions,coverage,validate};
})();
if(typeof module==='object')module.exports=AFSFleet;
