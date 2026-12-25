const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpFastStartBtn').textContent),/\u0924\u0947\u091c\u093c \u0917\u0924\u093f \u0938\u0947 \u092b\u093f\u0930 \u091a\u0932\u093e\u090f\u0901/);
assert.deepEqual(errors,[]);console.log('PASS Fast replay from start button in Hindi');});
