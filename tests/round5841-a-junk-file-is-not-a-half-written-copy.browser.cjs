const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5841: retrying a file whose own bytes say it is not media told the reader to "choose the file again once the
// copy has finished writing" - advice for a half-written copy, and false for a text file that will never become media.
// Round 5737 fixed the card, and 5841 the player line.
// Round 8673 then measured that a picked File is a snapshot, so no file can start a retry at all, and round 8674
// deleted the reload-failed file sentences that this test used to press a Retry to reach. What survives is the point
// the test was always making: a file whose bytes are not media is told so, on the card and on the player line, and is
// never told to wait for a copy that is still writing.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-junk5841-'));
const junk=path.join(dir,'junk.mp4');
fs.writeFileSync(junk,'not a video at all\n');
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
await p.setInputFiles('#lpFile',[junk]);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&(v.dataset.notMedia5737==='1');},null,{timeout:15000});
await p.waitForTimeout(400);
assert.match(await card(),/not a video or audio file/,'the card names the real problem');
assert.match(await line(),/not a video or audio file/,'and so does the player line ('+await line()+')');
assert.ok(!/copy has finished writing/.test(await line()),'neither tells the reader to wait for a copy ('+await line()+')');
assert.equal(await p.evaluate(()=>document.getElementById('recoveryRetry346').hidden),true,'and no Retry invites a reload that cannot help');
assert.deepEqual(errors,[]);
console.log('PASS a junk file is called what it is, not a half-written copy');
});
