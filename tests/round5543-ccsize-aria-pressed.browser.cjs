// The caption size chips were created with aria-pressed="false" and only the active class
// was updated, so every size read as "not pressed", including the one in use.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
 const state=()=>p.evaluate(()=>[...document.querySelectorAll('#lpSubSizes .chip')].map(c=>c.textContent+'='+c.getAttribute('aria-pressed')));
 assert.deepEqual(await state(),['Small=false','Medium=true','Large=false'],'the size in use is pressed');
 await p.evaluate(()=>{const c=[...document.querySelectorAll('#lpSubSizes .chip')];c[2].click();});
 await p.waitForTimeout(300);
 assert.deepEqual(await state(),['Small=false','Medium=false','Large=true'],'Large is pressed after the tap');
 await p.evaluate(()=>{const c=[...document.querySelectorAll('#lpSubSizes .chip')];c[0].click();});
 await p.waitForTimeout(300);
 assert.deepEqual(await state(),['Small=true','Medium=false','Large=false'],'Small is pressed after the tap');
 await p.locator('#langBtn').click();
 await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
 await p.waitForTimeout(400);
 const hi=await p.evaluate(()=>[...document.querySelectorAll('#lpSubSizes .chip')].map(c=>c.getAttribute('aria-pressed')));
 assert.deepEqual(hi,['true','false','false'],'a language switch keeps the pressed size');
 assert.deepEqual(errors,[]);
 console.log('PASS the caption size chips report their pressed state');
});
