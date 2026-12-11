const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8618: "Last good position" has to be a place playback actually reached, not wherever a person parked
// the cursor after it failed - otherwise the card promises to reload at a number nothing ever played. Pinned
// because it already holds, for two separate reasons: the position is sampled only while the element has no
// error, and an errored media element refuses a seek (currentTime stays at 0 and no timeupdate follows). The
// states tried, all on a link whose transfer is cut mid-file:
//   1. fail at 5s, then seek back to 1s - the element refuses, the line still names 0:04;
//   2. seek forward into the unbuffered tail while playing - the seek does not take, playback carries on, and
//      the line follows the real playback rather than the request;
//   3. the failure that follows reports 0:04, which is where playback actually was, and after the retry the
//      card and the line still agree about it (round 8617).
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8618-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const st=()=>p.evaluate(()=>({pos:document.getElementById('recoveryPosition346').textContent.trim(),
  msg:document.getElementById('recoveryMsg346').textContent.trim(),
  t:Math.round((document.getElementById('lpVideo').currentTime||0)*10)/10,
  err:document.getElementById('lpVideo').error?document.getElementById('lpVideo').error.code:null}));
const seconds=pos=>Number((pos.match(/0:(\d\d)/)||[])[1]);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>window.vpPlayUrl('https://q.test/cut.mp4'));
await p.waitForTimeout(900);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(1500);
const playing=await st();
assert.match(playing.pos,/Last good position: 0:0[1-2]/,'while playing the line follows playback ('+playing.pos+' at '+playing.t+'s)');
await p.evaluate(()=>{try{document.getElementById('lpVideo').currentTime=8.5;}catch(e){}});
await p.waitForTimeout(400);
const afterSeek=await st();
assert.ok(seconds(afterSeek.pos)<=2,'a seek that did not take does not move the remembered position ('+afterSeek.pos+')');
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const failed=await st();
assert.equal(failed.err,3,'the transfer ended mid-playback');
assert.match(failed.pos,/Last good position: 0:0[3-9]/,'the failure reports where playback got to ('+failed.pos+')');
assert.ok(Math.abs(seconds(failed.pos)-failed.t)<=1.5,'and that is where the element actually was ('+failed.pos+' vs '+failed.t+'s)');
await p.evaluate(()=>{try{document.getElementById('lpVideo').currentTime=1;}catch(e){}});
await p.waitForTimeout(600);
const afterBack=await st();
assert.equal(afterBack.pos,failed.pos,'the line is unchanged by a seek on a failed element ('+afterBack.pos+')');
assert.ok(afterBack.t<=0.5,'and the element itself did not move ('+afterBack.t+'s)');
await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();});
await p.waitForTimeout(2200);
const reloaded=await st();
assert.equal(reloaded.pos,failed.pos,'after the retry the line still names the played position ('+reloaded.pos+')');
assert.match(reloaded.msg,/reloaded from the start/,'and the card says the jump did not happen ('+reloaded.msg+')');
console.log('round 8618 ok, console errors:',errors.length);
});
