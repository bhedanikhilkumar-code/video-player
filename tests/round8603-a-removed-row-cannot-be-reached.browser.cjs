const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8603: removing a row while another file plays leaves that file in the input (the input is only
// replaced on a change event, and a removal is not one), so the picker holds a file the list does not -
// list 2, input 3, and the line counts the list. That is the same class as the pick label fixed in 8602, so
// the thing to prove is not that the entry sits there but that nothing can reach it: Prev, Next and shuffle
// walk localFiles, never the input, so the removed file must never load. Pinned here with that reason, so a
// later change that starts reading the input for stepping goes red instead of playing a file someone removed.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8603-'));
const mk=n=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12:duration=2','-f','lavfi','-i','sine=frequency=440:duration=2','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const a=mk('keep-one.mp4'), b=mk('keep-two.mp4'), z=mk('gone.mp4');
const rows=()=>p.evaluate(()=>[...document.querySelectorAll('#lpQueue li .file-name')].map(x=>x.textContent));
const loaded=()=>p.evaluate(()=>document.getElementById('lpVideo').dataset.fileName276||null);
const held=()=>p.evaluate(()=>(document.getElementById('lpFile').files||[]).length);
const label=()=>p.evaluate(()=>document.getElementById('lpPickName').textContent.trim());
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
const step=async(btn,times,seen)=>{
  for(let i=0;i<times;i++){
    await p.evaluate(id=>document.getElementById(id).click(),btn);
    await p.waitForTimeout(650);
    const nm=await loaded(); const list=await rows();
    assert.notEqual(nm,'gone.mp4','the removed file must never load via '+btn+' ('+nm+')');
    if(nm) assert.ok(list.includes(nm),'whatever loads is a row still in the list ('+nm+' vs '+list.join(',')+')');
    seen.push(nm);
  }
};
await p.setInputFiles('#lpFile',[a,b,z]);
await p.waitForTimeout(500);
assert.deepEqual(await rows(),['keep-one.mp4','keep-two.mp4','gone.mp4'],'all three are picked');
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-index="0"]').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.evaluate(()=>document.querySelector('#lpQueue button[data-file-remove="2"]').click());
await p.waitForTimeout(450);
assert.deepEqual(await rows(),['keep-one.mp4','keep-two.mp4'],'the removed row is gone from the list');
assert.equal(await loaded(),'keep-one.mp4','and the playing file is untouched');
assert.equal(await held(),3,'the input still holds the file it was given: a removal is not a change event');
assert.equal(await label(),'2 files chosen','so the line counts the list, not the input ('+await label()+')');
assert.match(await line(),/File 1 of 2: keep-one\.mp4/,'and the file-of-N line describes the list as it is now');
const seen=[];
await step('lpNext',4,seen);
await step('lpPrev',4,seen);
assert.ok(seen.includes('keep-two.mp4'),'Next reaches the file that is still in the list ('+seen.join(',')+')');
assert.ok(seen.includes('keep-one.mp4'),'and Prev comes back to the playing one');
await p.evaluate(()=>document.getElementById('lpShuffleBtn').click());
await step('lpNext',8,seen);
await p.evaluate(()=>document.getElementById('lpShuffleBtn').click());
// A fresh pick replaces the input wholesale, so the stale entry cannot survive that either.
await p.setInputFiles('#lpFile',[a,b]);
await p.waitForTimeout(500);
assert.equal(await held(),2,'a fresh pick replaces the input');
assert.deepEqual(await rows(),['keep-one.mp4','keep-two.mp4'],'and the list is the same two files');
const seen2=[];
await step('lpNext',3,seen2);
await step('lpPrev',3,seen2);
assert.ok(!seen.concat(seen2).includes('gone.mp4'),'no path in this run ever loaded the removed file');
console.log('round 8603 ok, loaded during walk:',seen.join(','));
console.log('console errors:',errors.length);
});
