// Test only. No identity simulation is included in the hosted Worker.
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
export function stores(){
  const db=new DatabaseSync(':memory:'),objects=new Map();
  db.exec(fs.readFileSync('drizzle/0000_research.sql','utf8'));
  return {DB:{
    prepare(sql){const statement=db.prepare(sql);return {bind:(...args)=>({
      first:()=>statement.get(...args),all:()=>({results:statement.all(...args)}),
      run:()=>({meta:statement.run(...args)}),query:sql.startsWith('SELECT')
    })};},
    batch(stmts){
      db.exec('BEGIN');
      try{
        const results=stmts.map(s=>s.query?s.all():s.run());
        db.exec('COMMIT');return results;
      }catch(e){db.exec('ROLLBACK');throw e;}
    }
  },BUCKET:{
    put(key,v){objects.set(key,v);},
    get(key){return objects.has(key)?{json:()=>JSON.parse(objects.get(key))}:null;},
    delete(keys){for(const key of [keys].flat())objects.delete(key);}
  },objects};
}
