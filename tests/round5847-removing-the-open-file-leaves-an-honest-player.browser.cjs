const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5847: after the open file is removed nothing is loaded. The sentence says it was open rather
// than playing: a file can be removed while failing, before producing a frame.
// Round 8866: round 8806 changed how to start again when rows remain but nothing is open. Previous
// starts at the last row and Next at the first, so a person can continue from the transport instead
// of hunting for a row. The old disabled-button assertions tested the behavior from before that change.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-honest5847-'));
const mk=n=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12:duration=2','-f','lavfi','-i','sine=frequency=440:duration=2','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const one=mk('one.mp4'),two=mk('two.mp4'),three=mk('three.mp4');
const st=()=>p.evaluate(()=>({name:document.getElementById('lpVideo').dataset.fileName276||null,line:document.getElementById('lpSessionMsg').textContent.trim(),prev:document.getElementById('lpPrev').disabled,next:document.getElementById('lpNext').disabled,rows:[...document.querySelectorAll('#lpQueue li')].map(li=>li.querySelector('.file-name').textContent)}));
await p.setInputFiles('#lpFile',[one,two,three]);
await p.waitForTimeout(400);
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="0"]').click());
await p.waitForTimeout(400);
const a=await st();
assert.equal(a.name,null,'nothing is loaded after the open file is removed');
assert.match(a.line,/Removed one\.mp4 from the selection while it was open\. Playback stopped\./,'the sentence says open, true whether it played or failed ('+a.line+')');
assert.equal(a.prev,false,'Previous is enabled when files remain');
assert.equal(a.next,false,'Next is enabled when files remain');
assert.deepEqual(a.rows,['two.mp4','three.mp4'],'the remaining rows are still there to play');
await p.locator('#lpPrev').click();
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.fileName276==='three.mp4');
assert.match((await st()).line,/File 2 of 2: three\.mp4/,'Previous starts at the last remaining row');
// Put two rows back, then remove the open one again to test Next from the same no-source state.
await p.setInputFiles('#lpFile',[one,two,three]);
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.fileName276==='one.mp4');
await p.locator('#lpQueue button[data-file-remove="0"]').click();
assert.equal((await st()).name,null,'no file is open before testing Next');
await p.locator('#lpNext').click();
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.fileName276==='two.mp4');
assert.match((await st()).line,/File 1 of 2: two\.mp4/,'Next starts at the first remaining row');
});
