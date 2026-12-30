const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5836: round 5831 closes the local recovery card when a YouTube video is selected. Closing it
// must not be the end of the card - the next local file that fails has to open it again, with its own
// name and its own sentence. A fix that closed the card by consuming its failure mark would leave a
// later file failing silently, which is the worse bug of the two.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-back5836-'));
const bad=path.join(dir,'second-file.mp4');
fs.writeFileSync(bad,'not media\n');
const state=()=>p.evaluate(()=>{const b=document.getElementById('localRecovery346');return {open:b.open,src:document.getElementById('recoverySource346').textContent.trim(),msg:document.getElementById('recoveryMsg346').textContent.trim()};});
await p.fill('#linkInput','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
await p.evaluate(()=>document.getElementById('loadBtn').click());
await p.waitForFunction(()=>{const f=document.querySelector('#frameBox iframe');return !!f&&/youtube-nocookie\.com\/embed\//.test(f.src);},null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal((await state()).open,false,'a YouTube video leaves the local card closed');
await p.setInputFiles('#lpFile',[bad]);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:15000});
await p.waitForTimeout(500);
const s=await state();
assert.equal(s.open,true,'the next file that fails opens the card again');
assert.equal(s.src,'second-file.mp4','and the card names that file');
assert.match(s.msg,/not a video or audio file/,'with the file wording, not a leftover from the video');
});
