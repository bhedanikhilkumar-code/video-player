const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8665: stepping away from a file that stopped partway and back again. Two questions, both about whether the
// surfaces describe the file in front of the person or the file that failed earlier.
// 1. The player's line is RECOMPUTED on entry, not remembered: coming back to the file names it ("File 1 of 2:
//    cut.mp4...") and only becomes the stopped-partway sentence when it fails again. A remembered line would have been
//    the failure sentence the moment the row was shown, describing an event that had not happened yet on this visit.
// 2. The row's "could not play" mark is not a separate memory either: it follows that line. It is on the row while the
//    sentence is, and off it while the file is being tried again - the mark and the line are one fact, which is why
//    they cannot disagree.
// Measured before pinning: with the file playing on return (a click is a gesture, so it starts), the mark is off at
// +150ms and back with the sentence at +2500ms when the transfer ends again; the other row keeps its own state
// throughout, and the card's position line never claims a position for a file that has not played yet on this visit.
// Falsified with: the mark forced on regardless of the line (71459's `show` argument made constant true). It goes red a
// step earlier than expected, at "the stopped row keeps its mark while the other plays" - with the mark decoupled from
// the line, the row that is PLAYING gets marked too, which is the same defect seen from the other side. A remembered
// line is what step 3's first sample would catch; that half was checked by reading the entry path, not by mutating it.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8665-'));
const mk=(n,t)=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t',t,'-f','lavfi','-i','sine=frequency=440','-t',t,'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const one=mk('one.mp4','10'), two=mk('two.mp4','14');
const full=fs.readFileSync(one);
const cut=path.join(dir,'cut.mp4'); fs.writeFileSync(cut,full.subarray(0,Math.floor(full.length*0.32)));
// 8661 gave this sentence its neighbour: on the first of two files Next is offered, so the sentence names it.
const STOPPED='This file stopped partway. It looks damaged or incomplete, so try another copy or Next file.';
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),pos:t('recoveryPosition346'),
    err:v.error?v.error.code:null,played:v.dataset.hasplayed||'-',
    rows:[...document.querySelectorAll('#lpQueue li')].map(li=>((li.querySelector('.file-name')||{}).textContent||'')+(li.querySelector('.file-fail')?' MARK':''))};});
await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(200);
await p.setInputFiles('#lpFile',[cut,two]);await p.waitForTimeout(1200);
// 1. Start the cut file (a picked file does not autoplay in this harness) and let the transfer end.
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.play().catch(()=>{});});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!(v.error&&v.dataset.hasplayed==='yes');},null,{timeout:25000});
await p.waitForTimeout(700);
let s=await st();
assert.equal(s.session,STOPPED,'the file that stopped says so on the player line ('+s.session+')');
assert.deepEqual(s.rows,['cut.mp4 MARK','two.mp4'],'and its row is marked ('+JSON.stringify(s.rows)+')');
// 2. Next: the other file plays, and it says nothing about the one behind it.
await p.evaluate(()=>document.getElementById('lpNext').click());
await p.waitForTimeout(1400);
s=await st();
assert.match(s.session,/File 2 of 2: two\.mp4/,'the line names the file that is now open ('+s.session+')');
assert.deepEqual(s.rows,['cut.mp4 MARK','two.mp4'],'the stopped row keeps its mark while the other plays ('+JSON.stringify(s.rows)+')');
// 3. Back to the file that stopped: the line is recomputed for this visit, and the mark follows it.
await p.evaluate(()=>document.getElementById('lpPrev').click());
await p.waitForTimeout(200);
s=await st();
assert.match(s.session,/File 1 of 2: cut\.mp4/,'coming back names the file, not the old failure ('+s.session+')');
assert.notEqual(s.session,STOPPED,'and it is not the remembered failure sentence ('+s.session+')');
assert.deepEqual(s.rows,['cut.mp4','two.mp4'],'the row is not marked while the file is being tried again ('+JSON.stringify(s.rows)+')');
// 4. It plays again (the click is a gesture) and ends again: the sentence and the mark come back together.
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!(v.error&&v.dataset.hasplayed==='yes');},null,{timeout:25000});
await p.waitForTimeout(700);
s=await st();
assert.equal(s.session,STOPPED,'failing again restores the sentence ('+s.session+')');
assert.deepEqual(s.rows,['cut.mp4 MARK','two.mp4'],'and the mark comes back with it ('+JSON.stringify(s.rows)+')');
console.log('round 8665 ok, console errors:',errors.length);
});
