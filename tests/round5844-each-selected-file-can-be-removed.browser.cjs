const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5844: a selection with no way to drop one file - losing one meant re-picking every other file.
// Each row now has its own Remove beside Play, named per file, and focus lands on the next row (or, when
// the list empties, the pick button, because the list itself is hidden then). Removing a file that is not
// playing leaves playback alone and moves the "File n of m" line with the file; removing the one that is
// playing stops it and says so, rather than keeping a source the list no longer holds.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-rm5844-'));
const mk=n=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12:duration=3','-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const a=mk('interview.mp4'), b=mk('notes.mp4'), cc=mk('third.mp4');
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('#lpQueue li')].map(li=>li.querySelector('.file-name').textContent));
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const focusInfo=()=>p.evaluate(()=>{const el=document.activeElement;return {id:el.id||null,idx:el.dataset?el.dataset.fileIndex:null};});
await p.setInputFiles('#lpFile',[a,b]);
await p.waitForTimeout(500);
assert.deepEqual(await rows(),['interview.mp4','notes.mp4'],'both files are in the selection');
assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('#lpQueue button[data-file-remove]')].map(x=>x.getAttribute('aria-label'))),
  ['Remove interview.mp4 from the selection','Remove notes.mp4 from the selection'],'each Remove names the file it drops');
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(600);
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="1"]').click());
await p.waitForTimeout(400);
assert.deepEqual(await rows(),['interview.mp4'],'the removed file is gone from the list');
assert.equal((await focusInfo()).idx,'0','focus lands on the next row, not the page');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').dataset.fileName276),'interview.mp4','the playing file is untouched');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').paused),false,'and it is still playing');
await p.setInputFiles('#lpFile',[a,cc,b]);
await p.waitForTimeout(400);
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="1"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2&&/third/.test(document.getElementById('lpVideo').dataset.fileName276||''),null,{timeout:15000});
assert.match(await line(),/File 2 of 3/,'the playing file is the second of three');
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="0"]').click());
await p.waitForTimeout(400);
assert.deepEqual(await rows(),['third.mp4','notes.mp4'],'the row above is gone');
assert.match(await line(),/File 1 of 2: third\.mp4/,'the line follows the file to its new place in the list ('+await line()+')');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').dataset.fileName276),'third.mp4','and the playing file is still the same one');
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="0"]').click());
await p.waitForTimeout(500);
assert.deepEqual(await rows(),['notes.mp4'],'only the other file is left');
assert.match(await line(),/Removed third\.mp4 from the selection while it was playing\. Playback stopped\./,'it says what happened ('+await line()+')');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').paused),true,'playback stopped');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').hasAttribute('src')),false,'and the player is not holding the removed file');
const frame=await p.evaluate(()=>({ph:document.getElementById('phText').textContent.trim(),vidHidden:document.getElementById('lpVideo').hidden}));
assert.equal(frame.vidHidden,true,'the video surface is gone rather than left as a frozen frame');
assert.equal(frame.ph,'Enter a link above to play a video here','the frame goes back to the prompt it shows at boot ('+frame.ph+')');
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="0"]').click());
await p.waitForTimeout(400);
assert.deepEqual(await rows(),[],'the selection is empty');
assert.equal((await focusInfo()).id,'lpPickBtn','with the list empty focus lands on the pick button, the next thing to do');
});
