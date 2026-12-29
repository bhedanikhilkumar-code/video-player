const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8654: "Last good position" is a claim about where playback happened. 8653 stopped the failure point being
// written as a place to resume; the card went on naming it: a 40 second file played to 6 and then jumped into the
// missing bytes showed "Last good position: 0:24" although nothing ever played there. The card should name the last
// place it played (6), and say nothing when nothing played at all. The failure sentence stays as it is - that one is
// about the file and it is true.
// Two ways to tell "played" from "broke" were tried and both failed, which is why the rule looks the way it does:
//   - a step size between samples re-baselines itself after a jump, so the sample after the jump looks like normal
//     playback and the break is accepted a moment later;
//   - the browser's played range alone is not enough either: a seek CREATES a range at its target (24 to 24.2), so
//     the end of the last range is the break, not a place that played.
// What holds is a range that either joins the last accepted position or spans at least a second of real playback.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8654-'));
const full=path.join(dir,'full.mp4'), cut=path.join(dir,'cut40.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=40','-f','lavfi','-i','sine=frequency=440:duration=40','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',full]);
const buf=fs.readFileSync(full);
fs.writeFileSync(cut,buf.subarray(0,Math.floor(buf.length*0.62)));
const card=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {pos:t('recoveryPosition346'),msg:t('recoveryMsg346'),t:Math.round((v.currentTime||0)*10)/10,
    err:v.error?v.error.code:null,hasplayed:v.dataset.hasplayed||null};
});
// 1. Play to 6, then jump into the bytes that are not there.
await p.setInputFiles('#lpFile',[cut]);
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(6500);
const played=await card();
assert.ok(played.t>4&&played.t<9,'the file played a few seconds first ('+played.t+')');
await p.evaluate(()=>{document.getElementById('lpVideo').currentTime=24;});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(900);
const stopped=await card();
assert.equal(stopped.err,3,'the jump raised the media error ('+stopped.err+')');
assert.doesNotMatch(stopped.pos,/0:24/,'the card does not name the break as a good position ('+stopped.pos+')');
assert.match(stopped.pos,/Last good position: 0:0[4-9]/,'it names the last place playback actually happened ('+stopped.pos+')');
assert.match(stopped.msg,/stopped partway/,'and the failure sentence is unchanged ('+stopped.msg+')');
// 2. The control: a file played to twelve and paused still says twelve.
await p.setInputFiles('#lpFile',[]);
await p.waitForTimeout(150);
await p.setInputFiles('#lpFile',[full]);
await p.waitForTimeout(1500);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.currentTime=12;v.play().catch(()=>{});});
await p.waitForTimeout(1500);
await p.evaluate(()=>{document.getElementById('lpVideo').pause();});
await p.waitForTimeout(600);
const paused=await card();
assert.match(paused.pos,/Last good position: 0:1[2-4]/,'a file that played to twelve names twelve ('+paused.pos+')');
console.log('round 8654 ok, console errors:',errors.length);
});
