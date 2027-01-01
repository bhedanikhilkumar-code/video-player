const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=1});
const t=()=>p.evaluate(()=>lpVideo.currentTime),dur=await p.evaluate(()=>lpVideo.duration);
await p.keyboard.press('BracketRight');assert.ok(Math.abs(await t()-dur)<0.05,'] clamps to end '+await t());
await p.keyboard.press('BracketLeft');assert.equal(await t(),0);
await p.keyboard.press('BracketLeft');assert.equal(await t(),0);
assert.deepEqual(errors,[]);console.log('PASS bracket keys skip thirty seconds clamped');});
