const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(600);
const val=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim());
assert.equal(await val(),'0.0 s','the readout opens the same way it reads after a reset');
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').getAttribute('aria-live')),'polite','and it is a live region so a screen reader hears the change');
await p.evaluate(()=>document.getElementById('lpSubPlus5').click());
await p.waitForTimeout(250);
assert.equal(await val(),'+5.0 s','the readout still follows the chips');
await p.evaluate(()=>document.getElementById('lpSubSyncReset').click());
await p.waitForTimeout(250);
assert.equal(await val(),'0.0 s','and Reset brings it back to the same wording');
assert.deepEqual(errors,[]);console.log('PASS the sync readout reads one way and announces changes');});
