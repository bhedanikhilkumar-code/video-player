const assert=require('node:assert/strict');
// Round 14956 (worker 8): one browser serves every guard of a run, and a second test still cannot see the first one's
// storage.
//
// The harness used to launch its own chrome per guard (1.16 s of a 12 s floor, measured) and now connects to one
// browser shared by the run. What makes that safe is the context: every guard opens its own, so localStorage,
// IndexedDB and cookies are per test exactly as before. This pins that - the first context writes all three, a second
// context in the same browser must see none of them, and the first must still see its own, so what is being proved is
// isolation rather than amnesia.
require('./round445-harness.cjs')(async({p,c,b,origin})=>{
 await p.setViewportSize({width:320,height:568});
 await p.goto(origin+'/?cb=14956-iso');
 await p.waitForFunction(()=>window.__vpMainOk325);
 // first context: a storage key, an IndexedDB row and a cookie, all under this origin
 const wrote=await p.evaluate(async()=>{
  localStorage.setItem('vp-iso-14956','first');
  document.cookie='vpiso14956=first;path=/';
  const ok=await new Promise(res=>{const rq=indexedDB.open('vp-iso-14956',1);
   rq.onupgradeneeded=()=>{rq.result.createObjectStore('rows')};
   rq.onsuccess=()=>{const db=rq.result;const tx=db.transaction('rows','readwrite');tx.objectStore('rows').put('first','k');
    tx.oncomplete=()=>{db.close();res(true)};tx.onerror=()=>res(false);};
   rq.onerror=()=>res(false);});
  return {key:localStorage.getItem('vp-iso-14956'),cookie:document.cookie.includes('vpiso14956=first'),db:ok};});
 assert.deepEqual(wrote,{key:'first',cookie:true,db:true},'the first context writes a key, a cookie and a row: '+JSON.stringify(wrote));
 // second context, same browser
 const c2=await b.newContext({serviceWorkers:'block'});
 try{
  const p2=await c2.newPage();
  await p2.goto(origin+'/?cb=14956-iso2');
  await p2.waitForFunction(()=>window.__vpMainOk325);
  const seen=await p2.evaluate(async()=>{
   const dbs=await (indexedDB.databases?indexedDB.databases():Promise.resolve([]));
   return {key:localStorage.getItem('vp-iso-14956'),cookie:document.cookie.includes('vpiso14956=first'),
    db:(dbs||[]).some(d=>d.name==='vp-iso-14956')};});
  assert.equal(seen.key,null,'a second context does not see the first one\'s localStorage: '+JSON.stringify(seen));
  assert.equal(seen.cookie,false,'a second context does not see the first one\'s cookie: '+JSON.stringify(seen));
  assert.equal(seen.db,false,'a second context does not see the first one\'s IndexedDB database: '+JSON.stringify(seen));
 } finally { await c2.close(); }
 // and the first context still has its own, so this is isolation and not a wipe
 const still=await p.evaluate(()=>({key:localStorage.getItem('vp-iso-14956'),cookie:document.cookie.includes('vpiso14956=first')}));
 assert.deepEqual(still,{key:'first',cookie:true},'the first context keeps its own storage: '+JSON.stringify(still));
 console.log('PASS round 14956: a second context in the same browser sees none of the first one\'s localStorage, cookie or IndexedDB ('+JSON.stringify({wrote,still})+')');
}).catch(e=>{console.error(e);process.exitCode=1;});
