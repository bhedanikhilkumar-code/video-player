const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpMuteBtn').textContent),/\u0906\u0935\u093e\u091c\u093c \u092c\u0902\u0926 \u092f\u093e \u091a\u093e\u0932\u0942 \u0915\u0930\u0947\u0902/);
assert.deepEqual(errors,[]);console.log('PASS Mute or unmute button in Hindi');});
