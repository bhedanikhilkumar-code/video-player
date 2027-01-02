const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8615: the sleep timer sets a flag that makes the queue stand down, and the countdown code returns early
// while that flag is set - so a link failing in that state would arm nothing and say nothing. Traced, it cannot
// happen: the flag's whole lifetime is one 'ended' dispatch on the player (the timer sets it, the queue reads it
// and stands down, the local player clears it as the last listener), and a media failure cannot fire inside that
// dispatch. So this pins the outcome a person would actually see rather than the mechanism: after a sleep stop,
// a link that fails is still described on both surfaces - the app does not go quiet because a timer fired.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8615-'));
const mk=n=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440','-t','3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const a=mk('one.mp4'); const A=fs.readFileSync(a);
await c.route('**/one.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:A}));
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const read=()=>p.evaluate(()=>({queue:document.getElementById('mediaQueueMsg347').textContent.trim(),
  line:document.getElementById('lpSessionMsg').textContent.trim(),
  rec:document.getElementById('mediaQueueRecoveryMsg349').textContent.trim(),
  sleep:(document.getElementById('sleepLabel')||{}).textContent,
  cur:(document.getElementById('lpVideo').currentSrc||'').split('/').pop(),
  flag:!!window.__vpSleepStopped300}));
await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;document.getElementById('mediaQueueRecovery349').open=true;});
await setOpt('mediaQueueSkip349',true); await setOpt('mediaQueueAuto347',true);
await p.setInputFiles('#lpFile',[a]); await p.waitForTimeout(1200);
await p.evaluate(()=>document.getElementById('sleepEndBtn').click()); await p.waitForTimeout(300);
await p.evaluate(()=>document.getElementById('lpClose').click()); await p.waitForTimeout(400);
await add('https://q.test/one.mp4'); await add('https://q.test/gone.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:20000});
await p.waitForTimeout(2000);
const stopped=await read();
assert.equal(stopped.cur,'one.mp4','the sleep stop left the queue where it was ('+stopped.cur+')');
assert.match(stopped.sleep,/Stopped at the end of the video \(sleep timer\)/,'the sleep line says why it stopped ('+stopped.sleep+')');
assert.doesNotMatch(stopped.queue,/Skipping/,'and the queue is not claiming to be skipping anything ('+stopped.queue+')');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[1].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(800);
const failed=await read();
assert.equal(failed.flag,false,'by the time anything can fail, the sleep flag is not set');
assert.match(failed.queue,/could not play/,'the queue card describes the failure ('+failed.queue+')');
assert.match(failed.line,/could not play/,'and so does the player line ('+failed.line+')');
console.log('round 8615 ok, console errors:',errors.length);
});
