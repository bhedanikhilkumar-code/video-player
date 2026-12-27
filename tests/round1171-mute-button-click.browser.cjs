const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
const st=()=>p.evaluate(()=>[lpVideo.muted,document.getElementById('lpMuteBtn').getAttribute('aria-pressed')]);
assert.deepEqual(await st(),[false,'false']);await p.locator('#lpMuteBtn').click();await p.waitForTimeout(200);assert.deepEqual(await st(),[true,'true']);
await p.locator('#lpMuteBtn').click();await p.waitForTimeout(200);assert.deepEqual(await st(),[false,'false']);
assert.deepEqual(errors,[]);console.log('PASS the Mute or unmute button switches the sound');});
