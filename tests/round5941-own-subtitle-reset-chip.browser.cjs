// The own subtitle row could shift its timing but not put it back, while the sync row has a Reset chip.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.evaluate(()=>window.__vpSubTick314(0,100,'abcdefghijk'));
assert.ok(await p.evaluate(()=>!!document.getElementById('subReset314')),'the own subtitle row has a Reset chip');
assert.equal(await p.evaluate(()=>document.getElementById('subReset314').hidden),true,'and it stays hidden until a subtitle is loaded');
await p.locator('#subFile314').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(500);
assert.ok(await p.evaluate(()=>!document.getElementById('subReset314').hidden),'it shows once the subtitle is loaded');
const at=(t)=>p.evaluate((tt)=>{window.__vpSubTick314(tt,100,'abcdefghijk');const o=document.getElementById('subOv314');return o.hidden?'':o.textContent.trim();},t);
assert.equal(await at(0.8),'hello','the cue shows at its own time to start with');
await p.evaluate(()=>{document.getElementById('subBack5').click();});
await p.waitForTimeout(200);
assert.equal(await at(0.8),'','a five-second shift moves it off that time');
await p.evaluate(()=>document.getElementById('subReset314').click());
await p.waitForTimeout(200);
assert.equal(await at(0.8),'hello','and Reset puts the timing back to zero in one tap');
assert.match(await p.evaluate(()=>document.getElementById('subReset314').textContent.trim()),/Reset|रीसेट|રીસેટ/,'the chip is labelled Reset');
assert.deepEqual(errors,[]);console.log('PASS the own subtitle row can reset its timing');});
