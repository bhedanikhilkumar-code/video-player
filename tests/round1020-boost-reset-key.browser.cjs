const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const v=()=>p.evaluate(()=>[document.getElementById('lpGain').value,document.getElementById('lpGainVal').textContent]);
for(let i=0;i<4;i++)await p.keyboard.press('}');await p.waitForTimeout(150);assert.deepEqual(await v(),['140','140%']);
await p.keyboard.press('*');await p.waitForTimeout(150);assert.deepEqual(await v(),['100','100%']);
assert.deepEqual(errors,[]);console.log('PASS star resets the volume boost');});
