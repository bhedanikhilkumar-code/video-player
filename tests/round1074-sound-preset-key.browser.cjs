const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
const f=()=>p.evaluate(()=>[...document.querySelectorAll('#lpEqPresets .chip')].map(c=>c.getAttribute('aria-pressed')).join('|'));
assert.equal(await f(),'true|false|false|false');await p.keyboard.press('?');await p.waitForTimeout(250);assert.equal(await f(),'false|true|false|false');
await p.keyboard.press('?');await p.waitForTimeout(250);assert.equal(await f(),'false|false|true|false');
assert.deepEqual(errors,[]);console.log('PASS question mark cycles the sound presets');});
