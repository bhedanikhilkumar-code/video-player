const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:320,height:700});await p.waitForTimeout(1200);
const r=await p.evaluate(()=>[0,1,2].map(i=>{const s=document.getElementById('wvSel'+i),row=s.parentElement;return [Math.round(s.getBoundingClientRect().right),Math.round(row.getBoundingClientRect().right)];}));
for(const [sr,rr] of r)assert.ok(sr<=rr+1,'select spills out of its row: '+JSON.stringify(r));
console.log('PASS a select next to a label stays inside its row at 320px');});
