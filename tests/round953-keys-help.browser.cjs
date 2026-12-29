const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.keyboard.press('h');
await p.waitForFunction(()=>(((document.getElementById('vpToast')||{}).innerText)||'').includes('O repeat, U undo jump, T time, I info'),null,{timeout:3000});
assert.deepEqual(errors,[]);console.log('PASS H shows file player key reminder');});
