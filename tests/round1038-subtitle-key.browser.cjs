const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
let n=0;p.on('filechooser',c=>{n++;});await p.waitForTimeout(500);await p.keyboard.press('|');await p.waitForTimeout(1000);if(!n){await p.keyboard.press('|');await p.waitForTimeout(1000);}
assert.ok(n>=1);
assert.deepEqual(errors,[]);console.log('PASS pipe opens the subtitle file chooser');});
