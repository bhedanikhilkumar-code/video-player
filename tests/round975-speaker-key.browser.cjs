const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{var b=document.getElementById('lpSinkBtn');window.__sk=0;b.hidden=true;b.addEventListener('click',e=>{e.stopImmediatePropagation();window.__sk++},true)});
await p.keyboard.press('@');await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__sk),0);
await p.evaluate(()=>{document.getElementById('lpSinkBtn').hidden=false});
await p.keyboard.press('@');await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__sk),1);
assert.deepEqual(errors,[]);console.log('PASS at sign clicks the speaker button only when it is shown');});
