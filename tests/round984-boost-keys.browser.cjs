const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);
const v=()=>p.evaluate(()=>[document.getElementById('lpGain').value,document.getElementById('lpGainVal').textContent]);
assert.deepEqual(await v(),['100','100%']);
await p.keyboard.press('{');await p.waitForTimeout(120);assert.equal((await v())[0],'100');
await p.keyboard.press('}');await p.keyboard.press('}');await p.waitForTimeout(150);assert.deepEqual(await v(),['120','120%']);
await p.keyboard.press('{');await p.waitForTimeout(150);assert.deepEqual(await v(),['110','110%']);
assert.deepEqual(errors,[]);console.log('PASS braces nudge the volume boost');});
