const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
await p.evaluate(()=>{window.__sub58=0;var b=document.getElementById('lpSubOff');b.hidden=true;b.addEventListener('click',()=>window.__sub58++,true);});
await p.keyboard.press('y');assert.equal(await p.evaluate(()=>window.__sub58),0);
await p.evaluate(()=>{document.getElementById('lpSubOff').hidden=false;});
await p.keyboard.press('y');assert.equal(await p.evaluate(()=>window.__sub58),1);
await p.evaluate(()=>{document.getElementById('lpSubOff').hidden=false;});
await p.keyboard.press('Y');assert.equal(await p.evaluate(()=>window.__sub58),2);
assert.deepEqual(errors,[]);console.log('PASS Y presses Subtitles off only while shown');});
