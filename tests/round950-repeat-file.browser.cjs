const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
assert.equal(await p.evaluate(()=>lpVideo.loop),false);
await p.keyboard.press('o');assert.equal(await p.evaluate(()=>lpVideo.loop),true,'O turns repeat on');
await p.keyboard.press('O');assert.equal(await p.evaluate(()=>lpVideo.loop),false,'O turns repeat off');
assert.deepEqual(errors,[]);console.log('PASS O toggles repeat for the open file');});
