// The folder filter in the import panel had no accessible name until a bookmarks file was parsed.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{document.getElementById('controls').hidden=false;document.getElementById('hxBtn').click();});
await p.waitForTimeout(400);
const label=()=>p.evaluate(()=>{const s=document.getElementById('hxFolder');return s.getAttribute('aria-label')||'';});
assert.equal(await p.evaluate(()=>document.getElementById('hxPanel').hidden),false,'the import panel is open');
assert.equal(await label(),'Folder','the folder filter has a name before any file is picked');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:20000});
await p.waitForTimeout(900);
const tr=await label();
assert.match(tr,/फ़ोल्डर|ફોલ્ડર/,'and the name is translated, got: '+tr);
assert.deepEqual(errors,[]);console.log('PASS the import panel folder filter has a translated name');});
