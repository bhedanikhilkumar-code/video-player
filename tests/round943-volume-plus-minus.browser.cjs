const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.muted=false;v.volume=0.5});
const vol=()=>p.evaluate(()=>lpVideo.volume),step=5;
await p.keyboard.press('Minus');assert.equal(await vol(),Math.round((0.5-step/100)*100)/100);
await p.keyboard.press('Equal');assert.equal(await vol(),0.5);
await p.locator('#lpVideo').evaluate(v=>{v.volume=0.98});await p.keyboard.press('Equal');assert.equal(await vol(),1);
await p.locator('#lpVideo').evaluate(v=>{v.volume=0.02;v.muted=true});await p.keyboard.press('Minus');assert.equal(await vol(),0);
assert.deepEqual(errors,[]);console.log('PASS plus equals minus keys adjust volume clamped');});
