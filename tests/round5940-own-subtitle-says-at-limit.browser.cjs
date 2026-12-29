// At the one-minute ceiling the own subtitle chips kept toasting a shift that never happened.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.evaluate(()=>window.__vpSubTick314(0,100,'abcdefghijk'));
await p.locator('#subFile314').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(500);
assert.ok(await p.evaluate(()=>!document.getElementById('subBack5').hidden),'the five-second chips are there to press');
const toastText=()=>p.evaluate(()=>{const t=document.getElementById('vpToast');return t?t.textContent.trim():'';});
await p.evaluate(()=>{for(let i=0;i<12;i++)document.getElementById('subBack5').click();});
await p.waitForTimeout(300);
assert.match(await toastText(),/Timing shifted by -60\.0s/,'twelve taps take the timing to the one-minute ceiling');
await p.evaluate(()=>document.getElementById('subBack5').click());
await p.waitForTimeout(300);
const atLimit=await toastText();
assert.match(atLimit,/already at its limit/,'a tap at the ceiling says the timing is at its limit');
assert.match(atLimit,/-60\.0 s/,'and shows the value it is stuck at');
assert.deepEqual(errors,[]);console.log('PASS the own subtitle chips say when the timing is at its limit');});
