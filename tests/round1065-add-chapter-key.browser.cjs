const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
const n=()=>p.evaluate(()=>document.getElementById('lpChList').children.length);
assert.equal(await n(),0);await p.keyboard.press('"');await p.waitForTimeout(300);assert.equal(await n(),1);
assert.deepEqual(errors,[]);console.log('PASS double quote adds a chapter');});
