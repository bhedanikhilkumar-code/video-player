const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.locator('#lpVideo').evaluate(v=>{v.pause();v.currentTime=1});
await p.keyboard.press('t');
await p.waitForFunction(()=>/^\d+:\d\d \/ \d+:\d\d$/.test(((document.getElementById('vpToast')||{}).innerText||'').split('\n').find(l=>/^\d+:\d\d \/ \d+:\d\d$/.test(l.trim()))?.trim()||''),null,{timeout:3000});
assert.deepEqual(errors,[]);console.log('PASS T shows time toast');});
