const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const fit=()=>p.evaluate(()=>lpVideo.style.objectFit),act=()=>p.evaluate(()=>document.querySelector('#lpViewModes .chip.active').dataset.value);
const start=await act();assert.equal(start,'fit');
await p.keyboard.press('z');assert.equal(await act(),'fill');assert.equal(await fit(),'cover');
await p.keyboard.press('z');assert.equal(await act(),'stretch');
await p.keyboard.press('z');assert.equal(await act(),'fit');assert.equal(await fit(),'contain');
assert.deepEqual(errors,[]);console.log('PASS Z cycles Fit, Fill, Stretch');});
