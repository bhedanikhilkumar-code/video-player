const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const want=await p.evaluate(()=>(lpVideo.videoWidth>0?lpVideo.videoWidth+'x'+lpVideo.videoHeight:'Audio')+', 1x');
await p.keyboard.press('i');
await p.waitForFunction(w=>(((document.getElementById('vpToast')||{}).innerText)||'').includes(w),want,{timeout:3000});
assert.deepEqual(errors,[]);console.log('PASS I shows size and speed toast '+want);});
