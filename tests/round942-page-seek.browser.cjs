const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=1});
const t=()=>p.evaluate(()=>lpVideo.currentTime),dur=await p.evaluate(()=>lpVideo.duration);
await p.keyboard.press('PageDown');assert.ok(Math.abs(await t()-dur)<0.05,'PageDown clamps to end '+await t());
await p.keyboard.press('PageUp');assert.equal(await t(),0);
await p.keyboard.press('PageUp');assert.equal(await t(),0);
assert.deepEqual(errors,[]);console.log('PASS page up and page down jump a minute clamped');});
