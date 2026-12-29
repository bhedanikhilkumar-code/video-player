const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);
await p.locator('#lpSubFile').setInputFiles(''+require('path').join(__dirname,'f6-sync.vtt')+'');await p.waitForTimeout(800);
const v=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent);
assert.ok(await p.evaluate(()=>!!document.getElementById('lpSubSyncVal')),'the subtitle timing readout exists');
await p.keyboard.press('Shift+F7');await p.waitForTimeout(300);assert.equal(await v(),'+5.0 s','Shift+F7 moves the subtitles five seconds later');
await p.keyboard.press('Shift+F6');await p.waitForTimeout(300);assert.equal(await v(),'0.0 s','Shift+F6 moves them five seconds earlier');
await p.keyboard.press('F7');await p.waitForTimeout(300);assert.equal(await v(),'+0.5 s','without Shift the key still steps half a second');
const en=await p.evaluate(()=>document.getElementById('sc49').textContent);
assert.match(en,/Shift: 5 s/,'the shortcut sheet says Shift makes the step five seconds');
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false', null,{timeout:20000});
await p.waitForTimeout(900);
const tr=await p.evaluate(()=>document.getElementById('sc49').textContent);
assert.match(tr,/Shift/,'the translated sheet row keeps the Shift hint');
assert.match(tr,/[\u0900-\u097F\u0A80-\u0AFF]/,'the sheet row is translated, not left in English');
assert.deepEqual(errors,[]);console.log('PASS Shift makes the subtitle sync keys step five seconds');});
