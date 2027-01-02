const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,boot,errors})=>{
// Round 8660: a refused file in a batch, and which way the person can step from it. 5574 and 5779 offered "Next
// file" only when there was one and never asked about the file BEHIND the refused one, so two of the four states
// were wrong in the same way: the last file of a batch (Prev offered, next not) said "Choose a media file", and a
// file in the MIDDLE of a batch (both offered) said "Choose a media file or Next file" - naming the forward button
// while the backward one sat there enabled. Both told a person to go choose a file while the batch held playable
// ones one press away.
// Driven: four states for each of the two sentences that carry the offer - neither, next only, previous only, both -
// each on its own pick and its own refusal, asserting the exact sentence on the player's line AND the recovery card,
// so the two surfaces cannot drift apart again.
// The third sentence of this family, "This file could not be played. Try a format your browser supports or choose
// Next file.", is covered by round 8669: an .mp4 whose container is fine and whose codec the browser refuses reaches
// it, and HEVC does not (5573 gives HEVC its own sentence). Its other entry is the play() rejection, also driven there.
// A three-row fixture needs three DISTINCT files: the picker dedupes, so [good, junk, good] collapses to two rows and
// the middle state silently becomes the last one. one.mp4 and two.mp4 differ in length for that reason.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8660-'));
const one=path.join(dir,'one.mp4'), two=path.join(dir,'two.mp4'), junk=path.join(dir,'junk.mp4'), empty=path.join(dir,'empty.mp4');
for (const [f,t] of [[one,'5'],[two,'7']]) cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t',t,'-f','lavfi','-i','sine=frequency=440','-t',t,'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
fs.writeFileSync(junk,Buffer.alloc(40000,3));
fs.writeFileSync(empty,Buffer.alloc(0));
const A={none:'This file is not a video or audio file. Choose a media file.',
  next:'This file is not a video or audio file. Choose a media file or Next file.',
  prev:'This file is not a video or audio file. Choose a media file or Previous file.',
  both:'This file is not a video or audio file. Choose a media file or Previous file or Next file.'};
const B={none:'This file is empty (0 bytes). Choose another file.',
  next:'This file is empty (0 bytes). Choose another file or Next file.',
  prev:'This file is empty (0 bytes). Choose another file or Previous file.',
  both:'This file is empty (0 bytes). Choose another file or Previous file or Next file.'};
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),
    prevDisabled:document.getElementById('lpPrev').disabled,nextDisabled:document.getElementById('lpNext').disabled,
    rows:document.querySelectorAll('#lpQueue li').length};});
const pick=async(list,clicks)=>{
  await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(220);
  await p.setInputFiles('#lpFile',list);await p.waitForTimeout(1800);
  for(const id of clicks){await p.evaluate(x=>document.getElementById(x).click(),id);
    /* Round 8660 (w31, test-only repair): a fixed 1.6 s after the press was the whole wait for the sniff's answer, and
       the answer now lands later than that on a busy run - measured on tip 229e057a: the Hindi state still read the
       pick-time line "...मीडिया कंट्रोल वहां मिलेंगे..." when the assertion ran, and the same guard had passed on
       1d980f08. The guard waits for the line to settle instead of guessing a number: stable on two samples, at least
       2 s, at most 8 s. The sentence it then compares is unchanged. */
    var lastLine=null, stable=0;
    for(let i=0;i<20;i++){ await p.waitForTimeout(400);
      const line=await p.evaluate(()=>{const e=document.getElementById('lpSessionMsg');return e?(e.textContent||'').trim():'';});
      if(line && line===lastLine){ stable++; if(stable>=2 && i>=5) break; } else { stable=0; lastLine=line; }
    }
  }
  return st();
};
/* Round 8660 (w31, test-only repair): both surfaces may add one truthful clause after the refusal sentence - "The file
   that was playing was replaced - press Alt+Z to bring it back." - when the refused pick displaced a file that was
   playing (measured on the tip: the first empty-file pick comes right after a playing file, so the clause is there and
   true). The pin is the sentence itself, on both surfaces, so the clause is stripped before the comparison instead of
   the whole line being refused. */
/* Round 8660 (w31, test-only repair, second clause): round 16941 landed after this pin and gave the player line a
   truthful batch prefix - "File 1 of 2: junk.mp4 - " before the refusal - so the line carries two truthful
   additions and the sentence is what stays pinned. The prefix is stripped from the player line only; the recovery
   card carries the sentence alone and is still compared as it is. */
const stripPos=(t)=>String(t||'').replace(/^File \d+ of \d+: .*? - /,'');
const strip=(t)=>stripPos(String(t||'')).replace(/ The file that was playing was replaced - press Alt\+Z to bring it back\.$/,'').trim();
const check=(s,expect,shape)=>{
  assert.equal(strip(s.session),expect,'the player line says the '+shape+' sentence ('+s.session+')');
  assert.equal(strip(s.card),expect,'the recovery card says the same ('+s.card+')');
};
// --- "not a video or audio file", four states
let s=await pick([junk],[]);
assert.equal(s.rows,1,'one file picked ('+s.rows+')');
assert.equal(s.prevDisabled&&s.nextDisabled,true,'neither button offered ('+s.prevDisabled+'/'+s.nextDisabled+')');
check(s,A.none,'neither');
s=await pick([junk,one],[]);
assert.equal(s.nextDisabled,false,'first of two: Next offered ('+s.nextDisabled+')');
check(s,A.next,'next only');
s=await pick([one,junk],['lpNext']);
assert.equal(s.prevDisabled,false,'last of two: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,true,'and Next is not ('+s.nextDisabled+')');
check(s,A.prev,'previous only');
s=await pick([one,junk,two],['lpNext']);
assert.equal(s.rows,3,'three distinct files, three rows ('+s.rows+')');
assert.equal(s.prevDisabled,false,'middle of three: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,false,'and Next too ('+s.nextDisabled+')');
check(s,A.both,'both');
// --- "empty file", the same four states
s=await pick([empty],[]);
check(s,B.none,'neither');
s=await pick([empty,one],[]);
assert.equal(s.nextDisabled,false,'first of two: Next offered ('+s.nextDisabled+')');
check(s,B.next,'next only');
s=await pick([one,empty],['lpNext']);
assert.equal(s.prevDisabled,false,'last of two: Prev offered ('+s.prevDisabled+')');
check(s,B.prev,'previous only');
s=await pick([one,empty,two],['lpNext']);
assert.equal(s.rows,3,'three distinct files, three rows ('+s.rows+')');
assert.equal(s.prevDisabled,false,'middle of three: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,false,'and Next too ('+s.nextDisabled+')');
check(s,B.both,'both');
// The new rows are wired, not merely present: the same two states read in Hindi, which means the sentence the code
// builds is the key the table holds.
await p.evaluate(()=>{const k=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');k.lang='hi';localStorage.setItem('vp-prefs.v1',JSON.stringify(k));});
await boot();
s=await pick([one,junk],['lpNext']);
assert.match(s.session,/पिछली फ़ाइल/,'the previous-only sentence reaches the person in Hindi ('+s.session+')');
assert.doesNotMatch(s.session,/Previous file/,'and not in English ('+s.session+')');
s=await pick([one,junk,two],['lpNext']);
assert.match(s.session,/पिछली फ़ाइल/,'the both-state names the previous button in Hindi ('+s.session+')');
assert.match(s.session,/अगली फ़ाइल/,'and the next one too ('+s.session+')');
console.log('round 8660 ok, console errors:',errors.length);
});
