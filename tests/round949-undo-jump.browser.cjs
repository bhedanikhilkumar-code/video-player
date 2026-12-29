const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=1});
const t=()=>p.evaluate(()=>lpVideo.currentTime),dur=await p.evaluate(()=>lpVideo.duration);
await p.keyboard.press('u');assert.ok(Math.abs(await t()-1)<0.05,'U with no jump does nothing');
await p.keyboard.press('End');assert.ok(Math.abs(await t()-(dur-1))<0.1);
await p.keyboard.press('u');assert.ok(Math.abs(await t()-1)<0.1,'U returns '+await t());
await p.keyboard.press('U');assert.ok(Math.abs(await t()-(dur-1))<0.1,'U again swaps forward');
assert.deepEqual(errors,[]);console.log('PASS U swaps back to where a key jump started');});
