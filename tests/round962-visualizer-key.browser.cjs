const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const st=()=>p.evaluate(()=>document.getElementById('lpVizBtn').getAttribute('aria-pressed'));
assert.equal(await st(),'false');
await p.keyboard.press('!');await p.waitForTimeout(200);assert.equal(await st(),'true');
await p.keyboard.press('!');await p.waitForTimeout(200);assert.equal(await st(),'false');
assert.deepEqual(errors,[]);console.log('PASS exclamation switches the visualizer');});
