const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.evaluate(()=>{var b=document.getElementById('lpBal');b.value='50';b.dispatchEvent(new Event('input',{bubbles:true}));});
assert.notEqual(await p.evaluate(()=>document.getElementById('lpBalVal').textContent),'Center');
await p.keyboard.press('~');await p.waitForTimeout(200);
assert.deepEqual(await p.evaluate(()=>[document.getElementById('lpBal').value,document.getElementById('lpBalVal').textContent]),['0','Center']);
assert.deepEqual(errors,[]);console.log('PASS tilde centers the balance');});
