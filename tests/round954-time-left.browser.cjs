const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=0.5});
await p.keyboard.press('e');
await p.waitForFunction(()=>/Left: 0:0[12]/.test(((document.getElementById('vpToast')||{}).innerText)||''),null,{timeout:3000});
assert.deepEqual(errors,[]);console.log('PASS E shows time left');});
