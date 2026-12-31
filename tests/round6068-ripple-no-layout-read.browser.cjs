// Round 6068 fix (w2): the click ripple measured its button with getBoundingClientRect on every
// click. That read forces a full layout of the page whenever anything is dirty, and on a language
// switch it cost 215 ms of blocked main thread before the repaint had written a single row.
// A click that lands on the button itself now takes the point from the event, so no layout is forced.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
await p.evaluate(()=>{window.__gb={};const d=Object.getOwnPropertyDescriptor(Element.prototype,'getBoundingClientRect');
  Element.prototype.getBoundingClientRect=function(){const k=(this.id||this.tagName||'?');window.__gb[k]=(window.__gb[k]||0)+1;return d.value.call(this);};});
await p.click('#langBtn');
const at=await p.evaluate(()=>{const r=document.querySelector('#langBtn .fx-ripple');return {gb:window.__gb,ripple:!!r,css:r?r.getAttribute('style'):''};});
assert.equal(at.ripple,true,'the button still shows its ripple');
assert.equal(at.gb.langBtn||0,0,'clicking the language button forced no layout read of that button');
assert.match(at.css,/width:\s*200%/,'the ripple is sized from the button, not from a measurement');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
const gb=await p.evaluate(()=>window.__gb);
assert.equal(gb.langBtn||0,0,'and the repaint itself forced none on that button either');
assert.match(await p.evaluate(()=>document.getElementById('faq1s').textContent),/[\u0900-\u097F]/,'and the page still repainted in Hindi');
assert.deepEqual(errors,[]);
console.log('PASS the click ripple takes its point from the event and forces no layout read of its button');});
