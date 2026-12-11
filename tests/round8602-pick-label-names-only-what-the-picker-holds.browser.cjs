const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8602: the line beside the picker says what the picker holds, and nothing else. Removing the file
// that was open clears the input, because the source it pointed at is gone - and the line went on naming a
// file anyway (or counting a selection the input no longer had), which is the same lie as a frame labelled
// with a clip it is not showing. With the input empty it now goes back to the prompt it shows at boot, and
// the files that will play are named where they are: the list and the "File n of m" line.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8602-'));
const mk=n=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12:duration=3','-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const a=mk('first.mp4'), b=mk('second.mp4'), d=mk('third.mp4');
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('#lpQueue li')].map(li=>li.querySelector('.file-name').textContent));
const label=()=>p.evaluate(()=>document.getElementById('lpPickName').textContent.trim());
const held=()=>p.evaluate(()=>(document.getElementById('lpFile').files||[]).length);
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
await p.setInputFiles('#lpFile',[a,b]);
await p.waitForTimeout(500);
assert.equal(await label(),'2 files chosen','two picked files are counted ('+await label()+')');
assert.equal(await held(),2,'and the picker holds them');
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="0"]').click());
await p.waitForTimeout(500);
assert.deepEqual(await rows(),['second.mp4'],'the removed file is gone from the list');
assert.equal(await held(),0,'removing the open file clears the picker, because its source is gone');
assert.equal(await label(),'No file chosen','so the line goes back to the prompt it shows at boot rather than naming a file the picker does not hold ('+await label()+')');
assert.match(await line(),/Removed first\.mp4 from the selection while it was open\. Playback stopped\./,'it says what happened ('+await line()+')');
// The file that will play next is named by the list and by the file-of-N line, so the label has nothing to add.
assert.equal((await rows()).join('|'),'second.mp4','the file that will play next is named in the list');
// Picking again restores a real count, and the label follows the new selection rather than the old one.
await p.setInputFiles('#lpFile',[d]);
await p.waitForTimeout(500);
assert.equal(await label(),'third.mp4','a fresh single pick is named again ('+await label()+')');
assert.equal(await held(),1,'and the picker holds it');
// One file, removed while open: the selection empties and the line is still the boot prompt.
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="0"]').click());
await p.waitForTimeout(400);
assert.deepEqual(await rows(),[],'the selection is empty');
assert.equal(await label(),'No file chosen','with nothing left the line is the boot prompt ('+await label()+')');
// A row removed while another file plays leaves the input alone, so the count keeps describing the list.
await p.setInputFiles('#lpFile',[a,b,d]);
await p.waitForTimeout(500);
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="2"]').click());
await p.waitForTimeout(400);
assert.deepEqual(await rows(),['first.mp4','second.mp4'],'a row that was not playing is dropped');
assert.equal(await held(),3,'the picker still holds the files it was given');
assert.equal(await label(),'2 files chosen','so the count follows the list ('+await label()+')');
console.log('round 8602 ok, console errors:',errors.length);
});
