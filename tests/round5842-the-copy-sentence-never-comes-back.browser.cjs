const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5842: the two file sources whose advice the player already knows cannot be followed. A file that is not media
// never becomes media, however long a reload runs, and an empty file has nothing to read. Neither may end up with the
// half-written copy sentence ("once the copy has finished writing"), and the empty file must not offer a Retry that
// reads the same nothing again.
// Round 8673 extended that to every snapshot source - the Retry is gone for both of them - and round 8674 deleted the
// reload-failed file sentences, so the copy sentence has no route back at all now. Both states are still checked here,
// because the sentence it must never come back to is the player's own line, not only the card's.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-copy5842-'));
const junk=path.join(dir,'junk.mp4'); fs.writeFileSync(junk,'not a video at all\n');
const empty=path.join(dir,'empty.mp4'); fs.writeFileSync(empty,'');
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const retryHidden=()=>p.evaluate(()=>document.getElementById('recoveryRetry346').hidden);
await p.setInputFiles('#lpFile',[junk]);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&v.dataset.notMedia5737==='1';},null,{timeout:15000});
await p.waitForTimeout(400);
const l1=await line();
assert.ok(!/copy has finished writing/.test(l1),'the not-media file never promises a copy still writing ('+l1+')');
assert.match(l1,/This file is not a video or audio file\. Choose a media file\./,'it names the real problem ('+l1+')');
await p.waitForTimeout(1500);
assert.equal(await line(),l1,'and the sentence holds rather than drifting to a give-up line');
assert.match(await card(),/not a video or audio file/,'the card agrees');
assert.equal(await retryHidden(),true,'and offers no Retry that would read the same bytes');
await p.setInputFiles('#lpFile',[empty]);
await p.waitForFunction(()=>/empty/i.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:15000});
await p.waitForTimeout(300);
const l2=await line();
assert.match(l2,/This file is empty \(0 bytes\)\. Choose another file\./,'an empty file says it is empty ('+l2+')');
assert.ok(!/copy has finished writing/.test(l2),'and does not ask the reader to wait for a copy');
assert.equal(await retryHidden(),true,'with no Retry that would read the same nothing again');
assert.deepEqual(errors,[]);
console.log('PASS neither hopeless file state is told to wait for a copy, and neither offers a dead Retry');
});
