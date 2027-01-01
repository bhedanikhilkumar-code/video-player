const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpCopyPreloadBtn').textContent),/\u092a\u094d\u0930\u0940\u0932\u094b\u0921 \u0938\u0947\u091f\u093f\u0902\u0917 \u0915\u0949\u092a\u0940 \u0915\u0930\u0947\u0902/);
assert.deepEqual(errors,[]);console.log('PASS Copy preload setting button in Hindi');});
