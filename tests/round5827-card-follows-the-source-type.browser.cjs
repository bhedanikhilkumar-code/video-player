const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5827: the card has three vocabularies for a failure - a picked file, a typed link and a queued
// link - and the source can change type between failures. Each failure must be described in the words
// of the source that actually failed, and the card must name that source, not the previous one. A card
// that kept the file's sentence while a queued link failed would send the person to the wrong fix.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-type5827-'));
const bad=path.join(dir,'broken-file.mp4');
fs.writeFileSync(bad,'not a video, just text\n');
await c.route('**/__bad5827.mp4',r=>r.fulfill({status:500,body:''}));
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const src=()=>p.evaluate(()=>document.getElementById('recoverySource346').textContent.trim());
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5827.mp4',name:'bad'}]),org);
await p.waitForTimeout(300);
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await src(),'broken-file.mp4','the card names the picked file');
assert.match(await card(),/not a video or audio file/,'the card uses the file wording for a file');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/bad5827/.test(v.currentSrc||'');},null,{timeout:15000});
await p.waitForTimeout(500);
assert.match(await src(),/localhost|127\.0\.0\.1/,'the card names the link by its host, not the file');
assert.match(await card(),/This queued link could not be played/,'the card uses the queue wording for a queued link');
assert.ok(!/not a video or audio file/.test(await card()),'the file sentence is gone once a link failed');
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/^blob:/.test(v.currentSrc||'');},null,{timeout:15000});
await p.waitForTimeout(500);
assert.equal(await src(),'broken-file.mp4','the card names the file again after a link');
assert.match(await card(),/not a video or audio file/,'and goes back to the file wording');
});
