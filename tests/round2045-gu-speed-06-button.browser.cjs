// GUARD-BUDGET: 90 s - measured 79.0 s under pool load on 2026-12-24 (three browser guards at a time on
// one CPU, the shape a landing samples in), against a 60 s default this box does not fit.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<2;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'gu');
assert.match(await p.evaluate(()=>document.getElementById('lpSpd06Btn').textContent),/\u0a9d\u0aa1\u0aaa 0.6x \u0a95\u0ab0\u0acb/);
assert.deepEqual(errors,[]);console.log('PASS Speed to 0.6x button in Gujarati');});
