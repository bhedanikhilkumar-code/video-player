const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const ok=await p.evaluate(()=>{var b=document.getElementById('lpTxtBtn');window.__tx=0;b.addEventListener('click',e=>{e.stopImmediatePropagation();window.__tx++},true);return !!b.offsetParent&&!b.disabled&&!b.hidden});
assert.equal(ok,true);await p.keyboard.press('$');await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__tx),1);
await p.evaluate(()=>{document.getElementById('lpTxtBtn').hidden=true});await p.keyboard.press('$');await p.waitForTimeout(200);assert.equal(await p.evaluate(()=>window.__tx),1);
assert.deepEqual(errors,[]);console.log('PASS dollar clicks the save list button');});
