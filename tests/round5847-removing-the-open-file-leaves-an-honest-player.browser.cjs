const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5847: after the open file is removed nothing is loaded, and the transport says so instead of
// pretending - Prev and Next are disabled, because there is no current file to step from, and the rows
// are the way back. The sentence says the file was open rather than playing: a file can be removed while
// it is failing and has never produced a frame.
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
assert.equal(a.prev,true,'Previous is disabled with no current file');
assert.equal(a.next,true,'Next is disabled with no current file');
assert.deepEqual(a.rows,['two.mp4','three.mp4'],'the remaining rows are still there to play');
await p.evaluate(()=>document.getElementById('lpShuffleBtn').click());
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').dataset.fileName276,null,{timeout:15000});
const b=await st();
assert.ok(['two.mp4','three.mp4'].includes(b.name),'a row still plays after the removal ('+b.name+')');
assert.match(b.line,/File \d of 2/,'and the file-of-N line describes the list as it now is ('+b.line+')');
});
