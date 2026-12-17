const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8670: the link queue's card has a Clear; the picked-file list had only a Remove on each row, so a person who
// picked twenty files by mistake had no way out except re-picking every other file - the dead end the link queue does
// not have. The list has one now, built to the same pattern: the rows go, the file already on screen keeps playing
// untouched (no pause, no reload, no seek), the note says what happened, and the undo puts the rows back.
// The playing file's row stays, and that is the one place this copy differs from the link card on purpose: a local
// file cannot be re-fetched, so a list that dropped the file the player is holding would leave the app's own words
// false everywhere they read the current file ("choose a local file first" while it plays). Round 443 already settled
// this rule for this queue - its editor greys out Remove on the playing row and labels it "Playing file - kept safe".
// The undo is asserted by identity and order, not by count: the same names in the same positions, the same row active.
// Two cards, two rules, and that is a reason rather than an inconsistency: the link card stops the playback it owns
// (round 7673) because a link can be fetched again, and this one keeps the playing row because a local file cannot -
// matching the link card here would put two rules in one queue. Do not "fix" the difference.
// The player block is its own closure: window.toast was exported and window.toastUndo was not, so a bare toastUndo()
// here is a ReferenceError - the clear worked and its undo was silently gone. Any lane calling across that closure
// hits the same wall; the zero-console-error assertion at the end of this test is what caught it.
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8670-'));
const mk=(name,secs,freq)=>{const f=path.join(D,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t',String(secs),'-f','lavfi','-i','sine=frequency='+freq,'-t',String(secs),'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const A=mk('alpha.mp4',6,440),B=mk('bravo.mp4',7,550),C=mk('charlie.mp4',8,660);
const st=()=>p.evaluate(()=>{
  const rows=[...document.querySelectorAll('#lpQueue li')].map(li=>{const b=li.querySelector('button[data-file-index]');const n=b&&b.querySelector('.file-name');
    return {name:n?n.textContent.trim():'',active:!!(b&&b.classList.contains('active')),current:b?b.getAttribute('aria-current'):null};});
  const v=document.getElementById('lpVideo'),chip=document.getElementById('lpClearSel8670'),toast=document.getElementById('vpToast');
  return {rows,count:rows.length,playing:!v.paused&&!v.ended,src:v.currentSrc||v.getAttribute('src')||'',t:v.currentTime,
    chip:!!chip,label:chip?chip.textContent.trim():'',aria:chip?chip.getAttribute('aria-label'):'',
    toast:toast?toast.textContent.trim():'',toastUndo:!!(toast&&toast.querySelector('.vp-undo')),
    fileLine:(document.getElementById('lpSessionMsg')||{}).textContent||''};});
await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(250);
await p.setInputFiles('#lpFile',[A,B,C]);await p.waitForTimeout(1800);
// A real click on the row, not a scripted .click(), so the browser treats play() as gesture-driven.
await p.click('#lpQueue li:nth-child(2) button[data-file-index]');
await p.waitForTimeout(1600);
let s=await st();
assert.equal(s.count,3,'three files are in the selection ('+s.count+')');
assert.equal(s.chip,true,'the selection offers a way to drop the whole batch ('+s.chip+')');
assert.equal(s.label,'Clear other files','and the control says what it does ('+s.label+')');
assert.match(s.aria,/Remove every other file/,'its announcement names the rows that go ('+s.aria+')');
assert.equal(s.playing,true,'the middle file is playing before the clear ('+s.playing+')');
const before={rows:s.rows.map(r=>r.name),active:s.rows.findIndex(r=>r.active),src:s.src,t:s.t};
assert.deepEqual(before.rows,['alpha.mp4','bravo.mp4','charlie.mp4'],'rows in the order they were picked ('+before.rows.join(',')+')');
assert.equal(before.active,1,'the playing row is the second one ('+before.active+')');
await p.click('#lpClearSel8670');
await p.waitForTimeout(900);
const a=await st();
assert.equal(a.count,1,'the other rows are gone ('+a.count+')');
assert.deepEqual(a.rows.map(r=>r.name),['bravo.mp4'],'the row left is the file on screen ('+a.rows.map(r=>r.name).join(',')+')');
assert.equal(a.rows[0].active,true,'and it is still the active row ('+a.rows[0].active+')');
assert.equal(a.playing,true,'playback was not stopped ('+a.playing+')');
assert.equal(a.src,before.src,'the same file is still open ('+a.src+' vs '+before.src+')');
assert.ok(a.t>before.t,'and it kept moving ('+before.t+' -> '+a.t+')');
assert.match(a.toast,/Cleared 2 other files\. The playing file stays open\./,'the note says what happened ('+a.toast+')');
assert.equal(a.toastUndo,true,'and offers the same undo the link card offers ('+a.toastUndo+')');
assert.match(a.fileLine,/bravo\.mp4/,'the player line still names the file it plays ('+a.fileLine+')');
// The undo: the same files, in the same order, with the same row active - not merely the same count.
await p.evaluate(()=>{const b=document.querySelector('#vpToast .vp-undo');if(b)b.click();});
await p.waitForTimeout(900);
const u=await st();
assert.deepEqual(u.rows.map(r=>r.name),before.rows,'the undo restores the same files in the same order ('+u.rows.map(r=>r.name).join(',')+')');
assert.equal(u.rows.findIndex(r=>r.active),before.active,'with the same row active again ('+u.rows.findIndex(r=>r.active)+')');
assert.equal(u.playing,true,'playback is still untouched ('+u.playing+')');
assert.equal(u.src,before.src,'the same source is open ('+u.src+')');
assert.ok(u.t>=a.t,'and the position did not jump backwards ('+a.t+' -> '+u.t+')');
// The singular note: two files picked, the second playing, so exactly one row goes.
await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(300);
await p.setInputFiles('#lpFile',[A,B]);await p.waitForTimeout(1700);
await p.click('#lpQueue li:nth-child(2) button[data-file-index]');await p.waitForTimeout(1300);
await p.click('#lpClearSel8670');
await p.waitForTimeout(700);
const one=await st();
assert.equal(one.count,1,'one row is left of the two ('+one.count+')');
assert.deepEqual(one.rows.map(r=>r.name),['bravo.mp4'],'and it is the file on screen ('+one.rows.map(r=>r.name).join(',')+')');
assert.match(one.toast,/Cleared 1 other file\. The playing file stays open\./,'the singular note ('+one.toast+')');
assert.equal(one.playing,true,'and playback is still running ('+one.playing+')');
// The chip is wired into the language pass, not merely present: it reads in Hindi after a switch.
await p.evaluate(()=>{const k=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');k.lang='hi';localStorage.setItem('vp-prefs.v1',JSON.stringify(k));});
await p.reload({waitUntil:'load'});await p.waitForTimeout(1300);
const hi=await p.evaluate(()=>{const c=document.getElementById('lpClearSel8670');return c?c.textContent.trim():'';});
assert.equal(hi,'\u092c\u093e\u0915\u0940 \u092b\u093c\u093e\u0907\u0932\u0947\u0902 \u0939\u091f\u093e\u090f\u0902','the chip reads in Hindi ('+hi+')');
assert.equal(errors.length,0,'no console errors on the way through ('+errors.join(' | ')+')');
console.log('round 8670 ok, console errors:',errors.length);
});
