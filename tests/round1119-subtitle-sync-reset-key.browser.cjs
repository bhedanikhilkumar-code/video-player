const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(800);
const v=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent);
await p.keyboard.press('F7');await p.keyboard.press('F7');await p.waitForTimeout(300);assert.equal(await v(),'+1.0 s');
await p.keyboard.press('F8');await p.waitForTimeout(300);assert.equal(await v(),'0.0 s');
assert.deepEqual(errors,[]);console.log('PASS F8 puts the subtitle timing back to zero');});
