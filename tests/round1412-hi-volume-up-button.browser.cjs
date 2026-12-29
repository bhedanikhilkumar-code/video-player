const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpVolUpBtn').textContent),/\u0906\u0935\u093e\u091c\u093c \u0925\u094b\u0921\u093c\u0940 \u092c\u0922\u093c\u093e\u090f\u0901/);
assert.deepEqual(errors,[]);console.log('PASS Volume up a little button in Hindi');});
