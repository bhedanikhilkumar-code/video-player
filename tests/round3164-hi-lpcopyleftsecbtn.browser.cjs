const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpCopyLeftSecBtn').textContent),/\u092c\u091a\u093e \u0938\u092e\u092f \u0938\u0947\u0915\u0902\u0921 \u092e\u0947\u0902 \u0915\u0949\u092a\u0940 \u0915\u0930\u0947\u0902/);
assert.deepEqual(errors,[]);console.log('PASS Copy time left in seconds button in Hindi');});
