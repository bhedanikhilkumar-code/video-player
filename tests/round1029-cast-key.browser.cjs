const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{window.__c=0;var b=document.getElementById('lpCastBtn');b.hidden=false;b.disabled=false;b.addEventListener('click',function(e){window.__c++;e.stopImmediatePropagation();},true);});
await p.keyboard.press('`');await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>window.__c),1);
await p.evaluate(()=>{document.getElementById('lpCastBtn').hidden=true;});await p.keyboard.press('`');await p.waitForTimeout(150);assert.equal(await p.evaluate(()=>window.__c),1);
assert.deepEqual(errors,[]);console.log('PASS backtick presses Cast only when offered');});
