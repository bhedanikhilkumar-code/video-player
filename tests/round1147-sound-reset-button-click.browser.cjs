const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.evaluate(()=>{var g=document.getElementById('lpGain');g.value='150';g.dispatchEvent(new Event('input',{bubbles:true}));var b=document.getElementById('lpBal');b.value='50';b.dispatchEvent(new Event('input',{bubbles:true}));});
await p.locator('#lpEqPresets .chip').nth(2).click();await p.waitForTimeout(200);
await p.locator('#lpSoundResetBtn').click();await p.waitForTimeout(300);
assert.deepEqual(await p.evaluate(()=>[document.getElementById('lpGain').value,document.getElementById('lpBal').value,document.querySelectorAll('#lpEqPresets .chip')[0].getAttribute('aria-pressed')]),['100','0','true']);
assert.deepEqual(errors,[]);console.log('PASS the Reset sound button clears boost, balance and equalizer');});
