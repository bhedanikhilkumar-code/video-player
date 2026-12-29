const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8672: the not-media state is 8671's shape one state over. A file whose first bytes are no media container
// at all has had its own sentence since 5737 - "This file is not a video or audio file. Choose a media file." - and
// the player line and the recovery card say it. The region under the picker went on guessing "It may be damaged, or
// in a format this browser cannot open" over the same failure, so one screen carried two stories about one event and
// the guess sat nearest the picker. It is corrected where the fact is decided, the byte sniff that sets
// notMedia5737, because that flag lands after the error event - the error handler cannot see it in time.
// The assertion is not "the picker says something else": it is that all three surfaces name the SAME neighbour, in
// all four shapes (neither, next only, previous only, both), because the sentence the other two carry already reads
// the two buttons and the picker has to agree with it rather than with a guess.
// The two states cannot both hold, and the test pins that: a 0-byte file has no bytes to sniff (empty5548 skips the
// sniff entirely), so it never carries notMedia5737 and never gets the not-media sentence - the more specific
// "This file is empty (0 bytes)" wins, which is what 8671 asserted for the picker line. A file with bytes that fail
// the sniff is never called empty.
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8672-'));
const txt=path.join(D,'notes.mp4');fs.writeFileSync(txt,'this is a text file, not a video at all\n'.repeat(40));
const zero=path.join(D,'zero.mp4');fs.writeFileSync(zero,Buffer.alloc(0));
const mk=(name,secs,freq)=>{const f=path.join(D,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t',String(secs),'-f','lavfi','-i','sine=frequency='+freq,'-t',String(secs),'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const g1=mk('one.mp4',6,440),g2=mk('two.mp4',7,550);
const S={none:'This file is not a video or audio file. Choose a media file.',
  next:'This file is not a video or audio file. Choose a media file or Next file.',
  prev:'This file is not a video or audio file. Choose a media file or Previous file.',
  both:'This file is not a video or audio file. Choose a media file or Previous file or Next file.'};
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():''};
  const el=document.getElementById('lpFileErr'),v=document.getElementById('lpVideo');
  return {picker:t('lpFileErr'),pickerHidden:!!(el&&el.hidden),line:t('lpSessionMsg'),card:t('recoveryMsg346'),
    notMedia:v.dataset.notMedia5737||'-',size:v.dataset.fileSize5575||'-',err:v.error?v.error.code:null,
    rows:document.querySelectorAll('#lpQueue li').length,mark:document.querySelectorAll('#lpQueue .file-fail').length};});
const pick=async(list)=>{await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(250);await p.setInputFiles('#lpFile',list);await p.waitForTimeout(2400);return st();};
const agree=(s,shape,where)=>{
  assert.equal(s.line,S[shape],where+': the player line carries the '+shape+' sentence ('+s.line+')');
  assert.equal(s.card,S[shape],where+': the recovery card carries it too ('+s.card+')');
  assert.equal(s.picker,S[shape],where+': and the line under the picker names the same neighbour ('+s.picker+')');
  assert.doesNotMatch(s.picker,/damaged|format this browser cannot open/,where+': the picker does not guess at damage or format ('+s.picker+')');};
// neither: the file is no media and there is nothing to move to
let s=await pick([txt]);
assert.equal(s.notMedia,'1','the byte sniff found no media container ('+s.notMedia+')');
assert.equal(s.size,'1600','and the file has bytes, so it is not the empty state ('+s.size+')');
assert.equal(s.err,4,'the browser refused it ('+s.err+')');
assert.equal(s.pickerHidden,false,'the line under the picker is up ('+s.pickerHidden+')');
assert.equal(s.mark,1,'the row keeps its could-not-play mark ('+s.mark+')');
agree(s,'none','no neighbour');
// next only: the good file is queued behind it
s=await pick([txt,g1]);
assert.equal(s.rows,2,'two files are queued ('+s.rows+')');
agree(s,'next','next only');
// previous only: the bad file is the last row
s=await pick([g1,txt]);
await p.click('#lpQueue li:nth-child(2) button[data-file-index]');
await p.waitForTimeout(2400);
s=await st();
assert.equal(s.notMedia,'1','the second file is the one without media ('+s.notMedia+')');
agree(s,'prev','previous only');
// both: the bad file sits between two playable ones
s=await pick([g1,txt,g2]);
await p.click('#lpQueue li:nth-child(2) button[data-file-index]');
await p.waitForTimeout(2400);
s=await st();
assert.equal(s.rows,3,'three files are queued ('+s.rows+')');
agree(s,'both','both neighbours');
// the two states cannot both hold: a 0-byte file is empty, never "not a video or audio file"
s=await pick([zero]);
assert.equal(s.size,'0','the zero file is 0 bytes ('+s.size+')');
assert.equal(s.notMedia,'-','so the byte sniff never ran on it ('+s.notMedia+')');
assert.equal(s.line,'This file is empty (0 bytes). Choose another file.','it gets the empty sentence ('+s.line+')');
assert.equal(s.picker,s.line,'on all three surfaces ('+s.picker+')');
assert.doesNotMatch(s.picker,/not a video or audio file/,'and is never called not-media ('+s.picker+')');
assert.equal(errors.length,0,'no console errors on the way through ('+errors.join(' | ')+')');
console.log('round 8672 ok, console errors:',errors.length);
});
