// Round 5959 fix (w2): removing the subtitle file left the sync row as it was - "+1.0 s" in the
// readout and "Subtitles shifted by +1.0 s." under a file that was gone.
const assert=require('node:assert/strict');require('./round538-harness.cjs')(async({p,errors})=>{
await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
await p.waitForFunction(()=>lpVideo.readyState>=2,null,{timeout:15000});
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
await p.click('#lpSubPlus05'); await p.click('#lpSubPlus05'); await p.waitForTimeout(400);
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent),'+1.0 s','the shift is applied first');
assert.match(await p.evaluate(()=>document.getElementById('lpSubSyncMsg').textContent),/shifted by \+1\.0 s/);
await p.evaluate(()=>document.getElementById('lpSubRm5958').click());
await p.waitForTimeout(500);
assert.equal(await p.locator('#lpVideo track').count(),0,'the file is gone');
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent),'0.0 s','the readout goes back to zero with the file');
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncMsg').textContent.trim()),'','and the shift line clears');
// a fresh file starts at zero too, not at the old shift
await p.locator('#lpSubFile').setInputFiles(require('path').join(__dirname,'f6-sync.vtt'));
await p.waitForTimeout(800);
assert.equal(await p.evaluate(()=>document.getElementById('lpSubSyncVal').textContent),'0.0 s');
assert.equal(await p.locator('#lpVideo track').count(),1);
assert.deepEqual(errors,[]);console.log('PASS the sync row clears when the subtitle file is removed');});
