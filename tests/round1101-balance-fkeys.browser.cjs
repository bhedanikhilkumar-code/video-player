const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
const v=()=>p.evaluate(()=>document.getElementById('lpBal').value);
assert.equal(await v(),'0');await p.keyboard.press('F4');await p.waitForTimeout(200);assert.equal(await v(),'10');
await p.keyboard.press('F3');await p.keyboard.press('F3');await p.waitForTimeout(300);assert.equal(await v(),'-10');
assert.deepEqual(errors,[]);console.log('PASS F3 and F4 move the balance');});
