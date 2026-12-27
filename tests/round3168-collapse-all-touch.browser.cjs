const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p})=>{
await p.setViewportSize({width:390,height:800});await p.waitForTimeout(600);
const r=await p.evaluate(()=>{const b=document.getElementById('secAllBtn').getBoundingClientRect();return [Math.round(b.height),Math.round(b.width),document.documentElement.scrollWidth,document.documentElement.clientWidth]});
assert.ok(r[0]>=44&&r[1]>=44,'Collapse all size '+r);assert.equal(r[2],r[3],'page scrolls sideways');
console.log('PASS Collapse all is a 44px touch target on phones');});
