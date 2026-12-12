const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,boot,errors})=>{
// Round 8661: the file that stops partway said "try another copy" and named no neighbour, while the link that stops
// partway has offered "Choose another link" since 5562 - two sources disagreeing about the same event, and the file
// one sending a person to fetch a copy while the batch held a file a press away. That disagreement is the finding.
// "Try another copy" stays: it is true advice about this file, and the four states change only what comes after it.
// Driven: a real mp4 truncated on disk, played until the browser stops it, in four states - alone, first of two, last
// of two, middle of three - asserting the exact sentence on the player's line and on the card, which say it in their
// own words, and then re-reading the last-of-two state in Hindi so the new rows are proven wired.
// The test waits for the error rather than for a fixed delay: a truncated file only stops partway once it has played a
// couple of seconds, and a fixed wait measured "still playing" on the same fixture that failed a moment later.
// Written down for whoever needs it later, and NOT part of this round: a truncated file picked ALONE sat at "Ready to
// play" and never started by itself in this harness, so the alone state had to be nudged with play(). Whether that is
// autoplay policy, the harness, or something the app does with a single short file is unknown - it may be nothing.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8661-'));
const mk=(name,secs)=>{const f=path.join(dir,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration='+secs,'-f','lavfi','-i','sine=frequency=440:duration='+secs,'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const one=mk('one.mp4','10'), two=mk('two.mp4','14');
const full=fs.readFileSync(one);
const cut=path.join(dir,'cut.mp4'); fs.writeFileSync(cut,full.subarray(0,Math.floor(full.length*0.32)));
const S={none:'This file stopped partway. It looks damaged or incomplete, so try another copy.',
  next:'This file stopped partway. It looks damaged or incomplete, so try another copy or Next file.',
  prev:'This file stopped partway. It looks damaged or incomplete, so try another copy or Previous file.',
  both:'This file stopped partway. It looks damaged or incomplete, so try another copy or Previous file or Next file.'};
const C={none:'This source stopped partway. The file looks damaged or incomplete, so try another copy.',
  next:'This source stopped partway. The file looks damaged or incomplete, so try another copy or Next file.',
  prev:'This source stopped partway. The file looks damaged or incomplete, so try another copy or Previous file.',
  both:'This source stopped partway. The file looks damaged or incomplete, so try another copy or Previous file or Next file.'};
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),
    prevDisabled:document.getElementById('lpPrev').disabled,nextDisabled:document.getElementById('lpNext').disabled,
    rows:document.querySelectorAll('#lpQueue li').length};});
const settle=async()=>{
  await p.waitForTimeout(900);
  await p.evaluate(()=>{const v=document.getElementById('lpVideo');if(v.paused&&!v.error)v.play().catch(()=>{});});
  await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!(v.error&&v.dataset.hasplayed==='yes');},null,{timeout:25000});
  await p.waitForTimeout(600);
  return st();
};
const pick=async(list,clicks)=>{
  await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(220);
  await p.setInputFiles('#lpFile',list);await p.waitForTimeout(1200);
  for(const id of clicks){await p.evaluate(x=>document.getElementById(x).click(),id);await p.waitForTimeout(600);}
  return settle();
};
const check=(s,shape)=>{
  assert.equal(s.session,S[shape],'the player line says the '+shape+' sentence ('+s.session+')');
  assert.equal(s.card,C[shape],'the card says it in its own words ('+s.card+')');
};
let s=await pick([cut],[]);
assert.equal(s.rows,1,'one file picked ('+s.rows+')');
assert.equal(s.prevDisabled&&s.nextDisabled,true,'no neighbour either way ('+s.prevDisabled+'/'+s.nextDisabled+')');
check(s,'none');
s=await pick([cut,one],[]);
assert.equal(s.nextDisabled,false,'first of two: Next offered ('+s.nextDisabled+')');
check(s,'next');
s=await pick([one,cut],['lpNext']);
assert.equal(s.prevDisabled,false,'last of two: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,true,'and Next is not ('+s.nextDisabled+')');
check(s,'prev');
s=await pick([one,cut,two],['lpNext']);
assert.equal(s.rows,3,'three distinct files, three rows ('+s.rows+')');
assert.equal(s.prevDisabled,false,'middle of three: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,false,'and Next too ('+s.nextDisabled+')');
check(s,'both');
// The rows are wired, not merely present: the last-of-two state reads in Hindi.
await p.evaluate(()=>{const k=JSON.parse(localStorage.getItem('vp-prefs.v1')||'{}');k.lang='hi';localStorage.setItem('vp-prefs.v1',JSON.stringify(k));});
await boot();
s=await pick([one,cut],['lpNext']);
assert.match(s.session,/पिछली फ़ाइल/,'the previous-only sentence reaches the person in Hindi ('+s.session+')');
assert.doesNotMatch(s.session,/Previous file/,'and not in English ('+s.session+')');
console.log('round 8661 ok, console errors:',errors.length);
});
