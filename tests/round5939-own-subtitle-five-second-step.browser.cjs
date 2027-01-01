const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.evaluate(()=>window.__vpSubTick314(0,100,'abcdefghijk'));
assert.ok(await p.evaluate(()=>!!document.getElementById('subFwd5')&&!!document.getElementById('subBack5')),'the own subtitle row has the two five-second chips');
assert.equal(await p.evaluate(()=>document.getElementById('subFwd5').hidden),true,'and they stay hidden until a subtitle is loaded');
await p.locator('#subFile314').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(500);
assert.ok(await p.evaluate(()=>!document.getElementById('subFwd5').hidden&&!document.getElementById('subBack5').hidden),'both five-second chips show once the subtitle is loaded');
const at=(t)=>p.evaluate((tt)=>{window.__vpSubTick314(tt,100,'abcdefghijk');const o=document.getElementById('subOv314');return o.hidden?'':o.textContent.trim();},t);
assert.equal(await at(6),'','the cue sits at half a second, so six seconds shows nothing yet');
await p.evaluate(()=>document.getElementById('subBack5').click());
await p.waitForTimeout(200);
assert.equal(await at(6),'hello','the -5s chip moves the half-second cue onto six seconds');
await p.evaluate(()=>document.getElementById('subFwd5').click());
await p.waitForTimeout(200);
assert.equal(await at(6),'','and the +5s chip takes it away again');
assert.match(await p.evaluate(()=>document.getElementById('subFwd5').getAttribute('aria-label')),/5 seconds later/,'the chip says what it does for a screen reader');
assert.deepEqual(errors,[]);console.log('PASS the own subtitle row steps five seconds');});
