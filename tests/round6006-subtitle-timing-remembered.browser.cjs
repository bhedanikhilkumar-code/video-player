// Round 6006 new (w2): a subtitle grabbed for a different release is often a second or two out, and the
// shift that fixed it was forgotten as soon as the file was loaded again. The shift is remembered per
// video file on this device now and comes back with the subtitle file. Removing the subtitle file
// forgets it, so a deliberate discard does not leave a hidden correction behind.
const assert=require('node:assert/strict'),path=require('node:path');require('./round538-harness.cjs')(async({p,boot,errors})=>{
const sub=''+path.join(__dirname,'f6-sync.vtt')+'';
const loadVideo=async()=>{await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2);};
const loadSub=async()=>{await p.locator('#lpSubFile').setInputFiles(sub);await p.waitForTimeout(1000);};
const val=()=>p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent.trim());
const msg=()=>p.evaluate(()=>document.getElementById('lpSubSyncMsg').textContent.trim());
await loadVideo(); await loadSub();
assert.equal(await val(),'0.0 s','a fresh file starts at zero');
await p.evaluate(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();});
await p.evaluate(()=>{document.getElementById('lpSubPlus5').click();document.getElementById('lpSubPlus5').click();});
await p.waitForTimeout(500);
assert.equal(await val(),'+10.0 s','the shift is set');
await boot(); await loadVideo(); await loadSub();
assert.equal(await val(),'+10.0 s','the shift comes back with the same file, got: '+await val());
assert.match(await msg(),/\+10\.0 s/,'and the row says it is applied, got: '+await msg());
await p.evaluate(()=>document.getElementById('lpSubRm5958').click());
await p.waitForTimeout(600);
assert.equal(await val(),'0.0 s','removing the subtitle file clears the row');
await boot(); await loadVideo(); await loadSub();
assert.equal(await val(),'0.0 s','and the timing is forgotten with it, got: '+await val());
assert.deepEqual(errors,[]);console.log('PASS the subtitle timing is remembered per file');});
