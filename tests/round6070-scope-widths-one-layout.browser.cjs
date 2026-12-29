// Round 6070 fix (w2): the library scope chips reserve their own bold width so the row does not jump
// when the chosen chip turns bold. It measured them one at a time - bold, read, unbold, next - so
// every read forced a fresh layout of the whole page: one layout per chip, and 123 ms of blocked main
// thread per language switch in the heavy state. All the bolding now happens before a single read pass,
// so the first read sees every chip already bold and the page is laid out once instead of four times.
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,errors})=>{
const chips=await p.evaluate(()=>document.querySelectorAll('#libScope button[data-scope]').length);
assert.ok(chips>=3,'the scope row is on the page');
await p.evaluate(()=>{window.__firstRead=null;const d=Object.getOwnPropertyDescriptor(Element.prototype,'getBoundingClientRect');
  Element.prototype.getBoundingClientRect=function(){
    if(!window.__firstRead&&this.matches&&this.matches('button[data-scope]'))
      window.__firstRead=[...document.querySelectorAll('#libScope button[data-scope]')].map(b=>b.style.fontWeight||'(none)');
    return d.value.call(this);};});
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:60000});
const first=await p.evaluate(()=>window.__firstRead);
assert.ok(first,'the repaint measured the scope chips');
assert.deepEqual(first.map(()=>0).map((_,i)=>first[i]),new Array(chips).fill('700'),
  'every chip is already bold when the first one is measured, so the measuring forces one layout, not one per chip: '+JSON.stringify(first));
const widths=await p.evaluate(()=>[...document.querySelectorAll('#libScope button[data-scope]')].map(b=>b.style.minWidth));
assert.equal(widths.filter(w=>/px$/.test(w)).length,chips,'every chip still reserves its bold width');
assert.match(await p.evaluate(()=>document.getElementById('faq1s').textContent),/[\u0900-\u097F]/,'and the page still repainted in Hindi');
assert.deepEqual(errors,[]);
console.log('PASS the scope chips are all bold before the first measurement, and each still reserves its width');});
