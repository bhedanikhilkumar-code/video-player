const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const fc=p.waitForEvent('filechooser',{timeout:3000});await p.keyboard.press('|');const ch=await fc;
assert.equal(await ch.element().evaluate(e=>e.id),'lpSubFile');
assert.deepEqual(errors,[]);console.log('PASS pipe opens the subtitle file chooser');});
