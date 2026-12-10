const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(800);
const v=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent);
assert.ok(await p.evaluate(()=>!!document.getElementById('lpSubSyncVal')),'the subtitle timing readout exists');
await p.keyboard.press('F7');await p.waitForTimeout(300);assert.equal(await v(),'+0.5 s','F7 moves the subtitles half a second later');
await p.keyboard.press('F7');await p.waitForTimeout(300);assert.equal(await v(),'+1.0 s','and keeps stepping by half a second');
await p.keyboard.press('F9');await p.waitForTimeout(400);assert.equal(await v(),'+1.0 s','F9 saves the timing and leaves it alone');
await p.keyboard.press('F8');await p.waitForTimeout(300);assert.equal(await v(),'0.0 s','F8 puts the timing back to zero');
await p.keyboard.press('F6');await p.waitForTimeout(300);assert.equal(await v(),'-0.5 s','F6 moves the subtitles half a second earlier');
assert.deepEqual(errors,[]);console.log('PASS the subtitle sync keys hit the right chips');});
