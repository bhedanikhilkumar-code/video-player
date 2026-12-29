const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8673: two states, one situation, two opposite rules. A 0-byte file had its Retry turned off (5576: reloading
// it reads the same empty file). A file whose bytes are not media kept its Retry on (5737: a half-written copy can
// still finish on disk). Both come from a File picked out of an input, and that File is a snapshot - the app took the
// file as it was when you picked it, so trying again reads the same wrong bytes.
// That is measured, not assumed: each file was picked, then replaced on disk with a complete valid mp4, then reloaded
// - files[0].size stayed 0 and stayed 1840, and the reload ended in the same failure both times. So 5576's rule was
// right, 5737's belief is what the measurement falsifies, and one rule covers both states instead of two that happen
// to agree.
// The button is hidden rather than greyed: a greyed Retry invites "why can't I?", and the answer is already in the
// sentence beside it telling the person to choose a file. Nothing is lost by removing it - the row's own Play
// re-opens the same file, which is the same press the Retry would have made.
// A link keeps its Retry: there the bytes behind the address can change. That is the boundary the rule keeps.
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8673-'));
const zero=path.join(D,'zero.mp4');fs.writeFileSync(zero,Buffer.alloc(0));
const txt=path.join(D,'notes.mp4');fs.writeFileSync(txt,'this is a text file, not a video at all\n'.repeat(40));
const m4v=(()=>{const f=path.join(D,'m4v.mp4');cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','4','-c:v','mpeg4','-q:v','8','-movflags','+faststart','-y',f]);return f;})();
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const d=id=>{const e=document.getElementById(id);return e?!!e.disabled:'(no el)'};
  const h=id=>{const e=document.getElementById(id);return e?!!e.hidden:'(no el)'};
  const v=document.getElementById('lpVideo'),row=document.querySelector('#lpQueue li button[data-file-index]');
  return {card:t('recoveryMsg346'),line:t('lpSessionMsg'),retryHidden:h('recoveryRetry346'),retryDisabled:d('recoveryRetry346'),
    cancelHidden:h('recoveryCancel346'),rowPlay:!!row,rowPlayDisabled:row?!!row.disabled:'(no row)',
    err:v.error?v.error.code:null,notMedia:v.dataset.notMedia5737||'-',size:v.dataset.fileSize5575||'-'};});
const pick=async(list)=>{await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(250);await p.setInputFiles('#lpFile',list);await p.waitForTimeout(2300);return st();};
// 1. the empty file: the rule 5576 already had, now by the general rule
let s=await pick([zero]);
assert.equal(s.size,'0','the file is 0 bytes ('+s.size+')');
assert.equal(s.retryHidden,true,'an empty snapshot offers no Retry ('+s.retryHidden+')');
assert.match(s.card,/This file is empty \(0 bytes\)/,'the card says what to do instead ('+s.card+')');
assert.equal(s.rowPlay,true,'the row is still there to re-open the file ('+s.rowPlay+')');
assert.equal(s.rowPlayDisabled,false,'and its Play is enabled ('+s.rowPlayDisabled+')');
// 2. the not-media file: the rule that was the opposite of it
s=await pick([txt]);
assert.equal(s.notMedia,'1','the sniff found no media container ('+s.notMedia+')');
assert.equal(s.retryHidden,true,'a not-media snapshot offers no Retry either ('+s.retryHidden+')');
assert.equal(s.cancelHidden,true,'and no Cancel beside it, because no retry can be pending ('+s.cancelHidden+')');
assert.match(s.card,/not a video or audio file/,'the card still says what the file is ('+s.card+')');
assert.equal(s.rowPlayDisabled,false,'the row Play is the way to re-open it ('+s.rowPlayDisabled+')');
// 3. a codec refusal: bytes are media, the browser refuses them, and the press is just as dead
s=await pick([m4v]);
assert.equal(s.size,String(fs.statSync(m4v).size),'the refused file has bytes ('+s.size+')');
assert.equal(s.err,4,'the browser refused the codec ('+s.err+')');
assert.equal(s.retryHidden,true,'so its Retry is gone too, by the same rule ('+s.retryHidden+')');
// 4. the reload-failed sentence belongs to a retry that can no longer start for a file: re-opening the row must not
// produce it. This is the dead copy 8673 leaves behind, pinned so it cannot come back by accident.
await p.evaluate(()=>{const b=document.querySelector('#lpQueue li button[data-file-index]');if(b)b.click();});
await p.waitForTimeout(2200);
s=await st();
assert.doesNotMatch(s.line,/The reload failed/,'re-opening a snapshot does not report a failed reload ('+s.line+')');
assert.doesNotMatch(s.card,/The reload failed/,'nor does the card ('+s.card+')');
// 5. the boundary the rule keeps: a link is not a snapshot, so its Retry stays. The bytes behind an address can
// change, which is the whole reason the button exists.
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value='http://127.0.0.1:1/nothing.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForTimeout(2600);
s=await st();
assert.equal(s.retryHidden,false,'a link keeps its Retry ('+s.retryHidden+')');
assert.equal(errors.length,0,'no console errors on the way through ('+errors.join(' | ')+')');
console.log('round 8673 ok, console errors:',errors.length);
});
