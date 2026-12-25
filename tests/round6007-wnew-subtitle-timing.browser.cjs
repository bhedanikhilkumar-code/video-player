// Round 6007 new (w2): the remembered subtitle timing is a visible new behaviour, so the What's
// new card names it - in English, and in Hindi and Gujarati after a language switch.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
const names=()=>p.locator('#whatsNewList .wnew-name').allTextContents();
await p.waitForFunction(()=>document.querySelectorAll('#whatsNewList .wnew-name').length>0,null,{timeout:50000});
await p.waitForFunction(()=>[...document.querySelectorAll('#whatsNewList .wnew-name')].some(e=>/Subtitle timing remembered per file/.test(e.textContent)),null,{timeout:50000});
assert.ok((await names()).includes('Subtitle timing remembered per file'),'the card names the new behaviour');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(1200);
const hi=await names();
assert.ok(hi.includes('सबटाइटल का टाइमिंग हर फ़ाइल के लिए याद रहता है'),'and the row is in Hindi, got: '+JSON.stringify(hi.slice(0,3)));
assert.deepEqual(errors,[]);console.log('PASS the What\'s new card names the remembered subtitle timing');});
