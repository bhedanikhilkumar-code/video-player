const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const st=()=>p.evaluate(()=>{var s=document.getElementById('lpFps');return [s.selectedIndex,s.options.length]});
const [i0,n]=await st();assert.ok(n>2);
await p.evaluate(()=>{var s=document.getElementById('lpFps');s.selectedIndex=0;s.dispatchEvent(new Event('change',{bubbles:true}))});
await p.keyboard.press('(');await p.waitForTimeout(150);assert.equal((await st())[0],0);
await p.keyboard.press(')');await p.waitForTimeout(150);assert.equal((await st())[0],1);
await p.keyboard.press(')');await p.keyboard.press('(');await p.waitForTimeout(150);assert.equal((await st())[0],1);
assert.deepEqual(errors,[]);console.log('PASS round brackets move the frame step size');});
