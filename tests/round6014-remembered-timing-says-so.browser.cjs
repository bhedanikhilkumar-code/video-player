// Round 6014 (w2): a subtitle timing that comes back by itself needs to say so - a reader who
// loaded the file yesterday has no way to know why the row is not at zero. The restored line says
// it was remembered, and the next click on a chip goes back to the plain line.
const assert=require('node:assert/strict');const path=require('node:path');
require('./round538-harness.cjs')(async({p,boot,errors})=>{
const sub=''+path.join(__dirname,'f6-sync.vtt')+'';
const load=async()=>{await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);await p.locator('#lpSubFile').setInputFiles(sub);await p.waitForTimeout(1000);};
const msg=()=>p.evaluate(()=>document.getElementById('lpSubSyncMsg').textContent.trim());
await load();
await p.evaluate(()=>document.getElementById('lpSubPlus5').click());await p.waitForTimeout(400);
assert.ok(!/Remembered/.test(await msg()),'a fresh shift is not announced as remembered, got: '+await msg());
await boot(); await load();
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim()),'+5.0 s','the shift came back');
assert.match(await msg(),/Remembered for this video/, 'and the line says it was remembered, got: '+await msg());
await p.evaluate(()=>document.getElementById('lpSubPlus5').click());await p.waitForTimeout(400);
assert.ok(!/Remembered/.test(await msg()),'the next click is a plain shift again, got: '+await msg());
await p.click('#langBtn');
await p.waitForFunction(()=>document.getElementById('langBtn').getAttribute('aria-busy')==='false',null,{timeout:8000});
await p.waitForTimeout(1000);
await boot(); await load();
assert.match(await msg(),/इस फ़ाइल के लिए याद रखा गया/,'and it reads in Hindi after a switch, got: '+await msg());
assert.deepEqual(errors,[]);console.log('PASS the restored timing says it was remembered');});
