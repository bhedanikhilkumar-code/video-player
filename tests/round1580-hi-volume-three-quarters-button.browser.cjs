const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
for(let i=0;i<1;i++){await p.locator('#langBtn').click();await p.waitForFunction(()=>langBtn.getAttribute('aria-busy')==='false', null,{timeout:30000});await p.waitForTimeout(300)}
assert.equal(await p.evaluate(()=>document.documentElement.lang),'hi');
assert.match(await p.evaluate(()=>document.getElementById('lpVol75Btn').textContent),/\u0906\u0935\u093e\u091c\u093c \u0924\u0940\u0928 \u091a\u094c\u0925\u093e\u0908 \u0915\u0930\u0947\u0902/);
assert.deepEqual(errors,[]);console.log('PASS Volume to three quarters button in Hindi');});
