const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.keyboard.press('F2');await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>document.querySelector('#scBox #sc47 b').classList.contains('key-echo')),true);
assert.deepEqual(errors,[]);console.log('PASS F2 lights its key cap');});
