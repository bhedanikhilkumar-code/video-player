const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:390,height:800});await p.waitForTimeout(800);
const r=await p.evaluate(()=>[...document.querySelectorAll('details>summary')].filter(e=>e.offsetParent&&e.getBoundingClientRect().width>0).map(e=>Math.round(e.getBoundingClientRect().height)));
assert.ok(r.length>20,'summaries found '+r.length);assert.ok(r.every(h=>h>=44),'short summaries: '+r.filter(h=>h<44).length+' of '+r.length);
console.log('PASS every visible collapsible heading is at least 44px tall on a phone');});
