const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{window.__cp=[];Object.defineProperty(lpVideo,'buffered',{value:{length:1,end:()=>37.4,start:()=>0},configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:t=>{window.__cp.push(t);return Promise.resolve()}},configurable:true})});await p.locator('#lpCopyBufBtn').click();await p.waitForTimeout(200);const r=await p.evaluate(()=>window.__cp);assert.deepEqual(r,['37s']);
assert.deepEqual(errors,[]);console.log('PASS the Copy buffered time button works');});
