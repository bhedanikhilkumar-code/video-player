const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{document.getElementById('lpTxtBtn').hidden=true});
await p.keyboard.press('$');await p.waitForTimeout(250);
assert.equal(await p.evaluate(()=>document.querySelector('#scBox #sc37 b').classList.contains('key-echo')),true);
assert.deepEqual(errors,[]);console.log('PASS dollar lights its key cap');});
