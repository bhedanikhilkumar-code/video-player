// The sync row marks its chips aria-disabled at the one-minute ceiling; the own subtitle chips did not.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(400);
await p.evaluate(()=>window.__vpSubTick314(0,100,'abcdefghijk'));
await p.locator('#subFile314').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(500);
const mark=(id)=>p.evaluate((i)=>document.getElementById(i).getAttribute('aria-disabled'),id);
assert.ok(await p.evaluate(()=>!document.getElementById('subBack5').hidden),'the timing chips are on the page');
assert.equal(await mark('subBack5'),'false','the chips start out ready to move');
await p.evaluate(()=>{for(let i=0;i<12;i++)document.getElementById('subBack5').click();});
await p.waitForTimeout(300);
assert.equal(await mark('subBack5'),'true','at the ceiling the -5s chip says it cannot go further');
assert.equal(await mark('subBack314'),'true','and so does the half-second one');
assert.equal(await mark('subFwd5'),'false','while the other direction is still open');
await p.evaluate(()=>document.getElementById('subReset314').click());
await p.waitForTimeout(300);
assert.equal(await mark('subBack5'),'false','Reset clears the mark again');
assert.equal(await mark('subBack314'),'false','on both back chips');
assert.deepEqual(errors,[]);console.log('PASS the own subtitle chips mark the timing limit');});
