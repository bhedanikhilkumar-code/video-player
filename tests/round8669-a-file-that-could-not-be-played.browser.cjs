const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8669: the fourth sentence of the refused-file family, the one round 8660 recorded as unreachable and left alone.
// It is reachable: an .mp4 whose container is fine and whose codec the browser refuses (MPEG-4 Part 2 video, or AC-3
// audio) passes the bytes sniff, never plays, and lands on "This file could not be played. Try a format your browser
// supports or choose Next file." - which offered Next in every state, including the LAST file of a batch, where Next is
// greyed out. A sentence naming a control the person cannot press is the defect; the middle of a batch also lost the
// Previous file it could press.
// The sentence now reads the same four-state answer the other three do (fileSteps8660), and the test asserts the
// sentence AND the state of the control it names, so a wording that outruns its buttons cannot pass.
const D=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8669-'));
const mk=(name,args)=>{const f=path.join(D,name);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error'].concat(args).concat(['-y',f]));return f;};
const good=mk('good.mp4',['-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart']);
const m4v=mk('m4v.mp4',['-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','4','-c:v','mpeg4','-q:v','8','-movflags','+faststart']);
const ac3=mk('ac3.mp4',['-f','lavfi','-i','sine=frequency=440','-t','4','-c:a','ac3','-movflags','+faststart']);
const S={none:'This file could not be played. Try a format your browser supports.',
  next:'This file could not be played. Try a format your browser supports or choose Next file.',
  prev:'This file could not be played. Try a format your browser supports or choose Previous file.',
  both:'This file could not be played. Try a format your browser supports or choose Previous file or Next file.'};
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),
    prevDisabled:document.getElementById('lpPrev').disabled,nextDisabled:document.getElementById('lpNext').disabled,
    rows:document.querySelectorAll('#lpQueue li').length,err:v.error?v.error.code:null,played:v.dataset.hasplayed||'-'};});
const pick=async(list,clicks)=>{
  await p.setInputFiles('#lpFile',[]);await p.waitForTimeout(220);
  await p.setInputFiles('#lpFile',list);await p.waitForTimeout(1700);
  for(const id of clicks){await p.evaluate(x=>document.getElementById(x).click(),id);await p.waitForTimeout(1700);}
  return st();};
const check=(s,shape)=>{
  assert.equal(s.session,S[shape],'the line says the '+shape+' sentence ('+s.session+')');
  if(shape==='none'||shape==='prev') assert.doesNotMatch(s.session,/Next file/,'and never names Next when Next is greyed out ('+s.session+')');
  if(shape==='prev') assert.doesNotMatch(s.session,/Previous file or Next file/,'nor both when only one is offered ('+s.session+')');
};
// neither
let s=await pick([m4v],[]);
assert.equal(s.err,4,'the refused codec really failed ('+s.err+')');
assert.equal(s.played,'no','and never played ('+s.played+')');
assert.equal(s.prevDisabled&&s.nextDisabled,true,'no neighbour either way ('+s.prevDisabled+'/'+s.nextDisabled+')');
check(s,'none');
// next only
s=await pick([m4v,good],[]);
assert.equal(s.nextDisabled,false,'first of two: Next offered ('+s.nextDisabled+')');
check(s,'next');
// previous only - the shape that named a greyed-out Next
s=await pick([good,m4v],['lpNext']);
assert.equal(s.prevDisabled,false,'last of two: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,true,'and Next is not ('+s.nextDisabled+')');
check(s,'prev');
// both
s=await pick([good,m4v,ac3],['lpNext']);
assert.equal(s.rows,3,'three distinct files ('+s.rows+')');
assert.equal(s.prevDisabled,false,'middle of three: Prev offered ('+s.prevDisabled+')');
assert.equal(s.nextDisabled,false,'and Next too ('+s.nextDisabled+')');
check(s,'both');
console.log('round 8669 ok, console errors:',errors.length);
});
