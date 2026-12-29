const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const st=()=>p.evaluate(()=>document.getElementById('lpNightBtn').getAttribute('aria-pressed'));
const a=await st();await p.keyboard.press('w');const b=await st();assert.notEqual(a,b);
await p.keyboard.press('W');assert.equal(await st(),a);
assert.deepEqual(errors,[]);console.log('PASS W toggles night sound');});
