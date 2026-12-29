const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const info=await p.evaluate(()=>{var b=document.getElementById('lpCopyBtn');window.__cp=0;b.addEventListener('click',()=>{window.__cp++});return {hidden:b.hidden,disabled:b.disabled,vis:!!b.offsetParent}});
await p.keyboard.press('#');await p.waitForTimeout(200);
const n=await p.evaluate(()=>window.__cp);
assert.equal(n,(info.vis&&!info.hidden&&!info.disabled)?1:0,JSON.stringify(info));
assert.deepEqual(errors,[]);console.log('PASS hash copies the file list',JSON.stringify(info));});
