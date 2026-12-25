const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:390,height:800});await p.waitForTimeout(800);
const n=await p.evaluate(()=>[...document.querySelectorAll('details>summary')].filter(e=>e.offsetParent&&getComputedStyle(e).display==='list-item').length);
assert.ok(n>=60,'summaries that keep their disclosure triangle: '+n);
console.log('PASS tall collapsible headings keep their disclosure triangle');});
