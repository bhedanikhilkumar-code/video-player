const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8645: an empty selection describes nothing that is gone. 8640 cleared the format line when the next file
// opens and 8641 the Retry sentence; this is the third way a local file leaves the screen - the person removes its
// row - and the question was whether anything on screen still describes it. Measured first: the recovery card drops
// back to its prompt, the picker line says no file is chosen, the format line goes, the player hides, and the
// session line names the removal that just happened, which is true. So nothing here is stale, and this pins it.
// The count line is pinned in the same test because removing a row is also where "File n of m" could keep a total
// that no longer exists (7681 fixed that once on the card; this is the same fact on the local line).
// Falsified with: the recovery card keeping the removed file's name turns step 2 red.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8645-'));
const bad=path.join(dir,'broken.mp4'), good=path.join(dir,'good.mp4'), second=path.join(dir,'second.mp4');
fs.writeFileSync(bad,Buffer.alloc(40000,3));
const mk=(f,t)=>cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t',String(t),'-f','lavfi','-i','sine=frequency=440','-t',String(t),'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
mk(good,6);mk(second,7);
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||''):'';};
  const box=document.getElementById('localRecovery346'),v=document.getElementById('lpVideo');
  return {cardOpen:!!(box&&box.open),cardSrc:t('recoverySource346'),cardPos:t('recoveryPosition346'),
    session:t('lpSessionMsg'),pick:t('lpPickName'),fileErr:t('lpFileErr'),
    rows:[...document.querySelectorAll('#lpQueue li')].map(li=>(li.querySelector('.file-name')||{}).textContent||''),
    vidHidden:!!(v&&v.hidden)};
});
const rm=i=>p.evaluate(n=>{const b=document.querySelector('#lpQueue button[data-file-remove="'+n+'"]');if(b)b.click();return !!b;},i);

// 1. A file that cannot play: the card names it, the row is marked, the format line is up.
await p.setInputFiles('#lpFile',[bad]);
await p.waitForTimeout(1400);
const open=await st();
assert.deepEqual(open.rows,['broken.mp4'],'the broken file is the row ('+open.rows.join(', ')+')');
assert.equal(open.cardSrc,'broken.mp4','the card names the file while it is the selection ('+open.cardSrc+')');
assert.ok(open.fileErr.length>0,'and the format line is up while it is current');

// 2. Remove that row: nothing on screen may still describe it.
await rm(0);
await p.waitForTimeout(1200);
const empty=await st();
assert.equal(empty.rows.length,0,'the row is gone ('+empty.rows.join(', ')+')');
assert.equal(empty.cardOpen,true,'the card stays open, so it is still something a person reads');
assert.doesNotMatch(empty.cardSrc,/broken\.mp4/,'and no longer names the removed file ('+empty.cardSrc+')');
assert.equal(empty.cardSrc,'Choose a file or open a direct link first.','it goes back to its prompt ('+empty.cardSrc+')');
assert.equal(empty.cardPos,'','with no position line under it ('+empty.cardPos+')');
assert.equal(empty.fileErr,'','the format line is gone with the file');
assert.equal(empty.pick,'No file chosen','and the picker line says nothing is chosen ('+empty.pick+')');
assert.equal(empty.vidHidden,true,'the player is hidden rather than showing the gone file');
assert.match(empty.session,/Removed broken\.mp4/,'the session line names the removal that just happened ('+empty.session+')');

// 3. Removing a row that is not the one playing keeps the count line true.
await p.setInputFiles('#lpFile',[good,second]);
await p.waitForTimeout(1300);
const two=await st();
assert.match(two.session,/File 1 of 2/,'two files are counted while both are there ('+two.session+')');
await rm(1);
await p.waitForTimeout(900);
const one=await st();
assert.deepEqual(one.rows,['good.mp4'],'the other row is gone ('+one.rows.join(', ')+')');
assert.match(one.session,/File 1 of 1: good\.mp4/,'and the line counts what is left, not what was there ('+one.session+')');
assert.doesNotMatch(one.session,/second\.mp4/,'naming only the file that is still open ('+one.session+')');
console.log('round 8645 ok, console errors:',errors.length);
});
