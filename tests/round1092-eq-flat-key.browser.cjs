const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.locator('#lpEqPresets .chip').nth(2).click();await p.waitForTimeout(200);
assert.equal(await p.evaluate(()=>document.querySelectorAll('#lpEqPresets .chip')[0].getAttribute('aria-pressed')),'false');
await p.keyboard.press('F2');await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>document.querySelectorAll('#lpEqPresets .chip')[0].getAttribute('aria-pressed')),'true');
assert.deepEqual(errors,[]);console.log('PASS F2 puts the equalizer back to Flat');});
