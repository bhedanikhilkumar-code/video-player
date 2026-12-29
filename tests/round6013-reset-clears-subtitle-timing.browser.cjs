// Round 6013 fix (w2): the remembered subtitle timing is a per-video memory like the speed and
// picture-look memories, and Reset to default left it behind - a fresh start kept a correction the
// reader had made for a video they may not remember. It goes with its siblings now.
const assert=require('node:assert/strict');const path=require('node:path');
require('./round538-harness.cjs')(async({p,errors})=>{
const store=()=>p.evaluate(()=>localStorage.getItem('vp-suboff.v1'));
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForTimeout(900);
await p.evaluate(()=>document.getElementById('lpSubPlus5').click());
await p.waitForTimeout(400);
assert.ok(await store(),'the timing is remembered while the reader works, got: '+await store());
const reload=p.waitForEvent('load');
await p.evaluate(()=>{document.getElementById('help').classList.remove('sec-collapsed'); document.getElementById('resetAllBtn').click();});
await p.waitForSelector('#vpAskBg .vp-ask-card');
await p.evaluate(()=>{const bg=document.getElementById('vpAskBg');const ok=[...bg.querySelectorAll('button')].pop();ok.click();});
await reload;
await p.waitForTimeout(1200);
assert.equal(await store(),null,'Reset to default forgets it, got: '+await store());
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);
await p.locator('#lpSubFile').setInputFiles(''+path.join(__dirname,'f6-sync.vtt')+'');
await p.waitForTimeout(1000);
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim()),'0.0 s','and the next subtitle starts at zero again');
assert.deepEqual(errors,[]);console.log('PASS Reset to default forgets the remembered subtitle timing');});
