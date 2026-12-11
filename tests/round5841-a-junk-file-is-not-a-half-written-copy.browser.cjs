const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5841: retrying a file whose own bytes say it is not media told the reader to "choose the file
// again once the copy has finished writing" - advice for a half-written copy, and false for a text file
// that will never become media. Round 5737 fixed the card; the player line kept saying it.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-junk5841-'));
const junk=path.join(dir,'junk.mp4');
fs.writeFileSync(junk,'not a video at all\n');
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
await p.setInputFiles('#lpFile',[junk]);
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&(v.dataset.notMedia5737==='1');},null,{timeout:15000});
await p.waitForTimeout(400);
assert.match(await card(),/not a video or audio file/,'the card names the real problem before any retry');
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/The reload failed/.test(document.getElementById('lpSessionMsg').textContent),null,{timeout:10000});
await p.waitForTimeout(300);
const l=await line();
assert.ok(!/copy has finished writing/.test(l),'the player line does not promise a copy that is still writing ('+l+')');
assert.match(l,/The reload failed\. This file is not a video or audio file\. Choose a media file\./,'it says the file is not media ('+l+')');
assert.match(await card(),/not a video or audio file/,'and the card still agrees');
});
