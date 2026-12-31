const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const list=()=>p.evaluate(()=>{const u=document.getElementById('whatsNewList');return u?u.textContent:'';});
assert.ok(await p.evaluate(()=>!!document.getElementById('whatsNewList')),'the What is new list is on the page');
await p.waitForFunction(()=>{const u=document.getElementById('whatsNewList');return !!u&&u.textContent.indexOf('Subtitle five-second step')>=0;},null,{timeout:25000});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:20000});
await p.waitForTimeout(900);
const tr=await p.evaluate(()=>window.T("Subtitle five-second step"));
assert.ok(/पाँच सेकंड|પાંચ સેકંડ/.test(tr),'the new What is new row is translated too, not left in English, got: '+tr);
assert.deepEqual(errors,[]);console.log('PASS What is new lists the five-second subtitle step');});
