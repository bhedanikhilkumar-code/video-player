const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpMuteStartBtn').textContent),/\u092e\u094d\u092f\u0942\u091f \u0915\u0930\u0947\u0902 \u0914\u0930 \u0936\u0941\u0930\u0942 \u092a\u0930 \u091c\u093e\u090f\u0901/);
assert.deepEqual(errors,[]);console.log('PASS Mute and go to start button in Hindi');});
