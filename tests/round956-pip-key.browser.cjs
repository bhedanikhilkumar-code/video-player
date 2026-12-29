const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{window.__pip56=0;var b=document.getElementById('lpPip');b.hidden=true;b.addEventListener('click',()=>window.__pip56++,true);});
await p.keyboard.press('q');assert.equal(await p.evaluate(()=>window.__pip56),0);
await p.evaluate(()=>{document.getElementById('lpPip').hidden=false;});
await p.keyboard.press('q');assert.equal(await p.evaluate(()=>window.__pip56),1);
await p.keyboard.press('Q');assert.equal(await p.evaluate(()=>window.__pip56),2);
assert.deepEqual(errors,[]);console.log('PASS Q presses the PiP button only when available');});
