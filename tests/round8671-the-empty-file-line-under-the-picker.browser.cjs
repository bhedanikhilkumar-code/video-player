const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8671: the lead was "the empty-file retry", and the retry itself turned out to be right - a 0-byte file has
// its Retry greyed out (5576) and the player line and the recovery card both say "This file is empty (0 bytes).
// Choose another file." (8660). The defect was one line over: the region under the file picker wrote its own
// sentence about the same event, and it guessed - "It may be damaged, or in a format this browser cannot open" -
// over a file whose size the app already knows. One screen, two stories about one failure, and the wrong one is the
// line nearest the picker, which offers no action the person can take.
// That is the general shape of this family, not this instance: one screen carried two stories about one event, and
// the wrong one sat nearest the picker. It is not that a sentence was wrong on its own - a second surface guessed
// where a first one already knew, and the guess was placed where the person was looking. The next person will meet
// it as a third surface (8672 met it one state over, in the not-media sentence), so check each surface against the
// fact the app already holds rather than against the sentence beside it.
// The format sentence is right for a file whose bytes are fine and whose codec the browser refuses, so this test
// asserts both: the empty file gets the empty sentence on both surfaces, and the refused codec still gets the
// format advice. A fix that swapped one for the other everywhere would pass the first check and fail the second.
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8671-'));
const zero=path.join(D,'zero.mp4');fs.writeFileSync(zero,Buffer.alloc(0));
const mk=(name,args)=>{const f=path.join(D,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error'].concat(args).concat(['-y',f]));return f;};
const good=mk('good.mp4',['-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart']);
const m4v=mk('m4v.mp4',['-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','4','-c:v','mpeg4','-q:v','8','-movflags','+faststart']);
const FORMAT='This file could not be played. It may be damaged, or in a format this browser cannot open.';
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const el=document.getElementById('lpFileErr'),v=document.getElementById('lpVideo');
  return {picker:t('lpFileErr'),pickerHidden:!!(el&&el.hidden),line:t('lpSessionMsg'),card:t('recoveryMsg346'),
    rows:document.querySelectorAll('#lpQueue li').length,err:v.error?v.error.code:null,size:v.dataset.fileSize5575||'-'};});
const pick=async(list)=>{await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(250);await p.setInputFiles('#lpFile',list);await p.waitForTimeout(2000);return st();};
// 1. a 0-byte file on its own: the picker's line says the file is empty, not that it may be damaged
let s=await pick([zero]);
assert.equal(s.size,'0','the element knows the file is 0 bytes ('+s.size+')');
assert.equal(s.err,4,'and the browser refused it ('+s.err+')');
assert.equal(s.pickerHidden,false,'the line under the picker is up ('+s.pickerHidden+')');
assert.equal(s.line,'This file is empty (0 bytes). Choose another file.','the player line says the file is empty ('+s.line+')');
assert.equal(s.picker,'This file is empty (0 bytes). Choose another file.','and so does the line under the picker ('+s.picker+')');
assert.doesNotMatch(s.picker,/damaged|format this browser cannot open/,'the picker does not guess at damage or format ('+s.picker+')');
// 2. with a playable file behind it the sentence names the control the person can press, on both surfaces
s=await pick([zero,good]);
assert.equal(s.rows,2,'two files are queued ('+s.rows+')');
assert.equal(s.picker,'This file is empty (0 bytes). Choose another file or Next file.','the picker names the Next file ('+s.picker+')');
assert.equal(s.picker,s.line,'the two lines about this one event agree ('+s.picker+' vs '+s.line+')');
assert.equal(s.card,s.line,'and the recovery card agrees with them ('+s.card+')');
// 3. the format advice survives for the file it is true of: bytes fine, codec refused
s=await pick([m4v]);
assert.equal(s.err,4,'the refused codec really failed ('+s.err+')');
assert.equal(s.picker,FORMAT,'a codec refusal keeps the format sentence ('+s.picker+')');
assert.doesNotMatch(s.picker,/is empty/,'and is not called empty ('+s.picker+')');
assert.equal(errors.length,0,'no console errors on the way through ('+errors.join(' | ')+')');
console.log('round 8671 ok, console errors:',errors.length);
});
