const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=0});
await p.keyboard.press('g');assert.equal(await p.evaluate(()=>document.activeElement.id),'lpJump');
await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('G');assert.equal(await p.evaluate(()=>document.activeElement.id),'lpJump');
assert.deepEqual(errors,[]);console.log('PASS G focuses file jump-to-time box');});
