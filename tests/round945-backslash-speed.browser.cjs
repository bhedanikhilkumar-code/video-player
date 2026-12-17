const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=1});
const r=()=>p.evaluate(()=>lpVideo.playbackRate);
await p.keyboard.press('>');await p.keyboard.press('>');assert.ok(await r()>1,'faster '+await r());
await p.keyboard.press('Backslash');assert.equal(await r(),1);
await p.keyboard.press('<');assert.ok(await r()<1);await p.keyboard.press('Backslash');assert.equal(await r(),1);
assert.deepEqual(errors,[]);console.log('PASS backslash resets speed to 1x');});
