const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8617: a retry clears the element's source for a moment while it reloads, and the card read that
// moment as "the source changed" - so after a retry that could not jump back, the card said "Source reloaded
// from the start. This source would not jump back to where it stopped." while the position line directly
// beneath it said "This source has not played yet", throwing away the very position the sentence above was
// built from. The position is a fact about the source, so a reload of the same source keeps it; only a
// different source starts from nothing.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8617-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const st=()=>p.evaluate(()=>({pos:document.getElementById('recoveryPosition346').textContent.trim(),
  msg:document.getElementById('recoveryMsg346').textContent.trim(),
  t:Math.round((document.getElementById('lpVideo').currentTime||0)*10)/10,
  err:document.getElementById('lpVideo').error?document.getElementById('lpVideo').error.code:null}));
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
const blank=await st();
assert.equal(blank.pos,'','with nothing loaded the position line says nothing ('+blank.pos+')');
await p.evaluate(()=>window.vpPlayUrl('https://q.test/cut.mp4'));
await p.waitForTimeout(1200);
assert.match((await st()).pos,/has not played yet/,'a source that has not played says so');
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
const failed=await st();
assert.equal(failed.err,3,'the transfer really ended mid-playback');
assert.match(failed.pos,/Last good position: 0:0[3-9]/,'the position line names where it got to ('+failed.pos+')');
const claimed=Number((failed.pos.match(/0:(\d\d)/)||[])[1]);
assert.ok(Math.abs(claimed-failed.t)<=1.5,'and that is where playback actually was ('+failed.pos+' vs '+failed.t+'s)');
await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();});
await p.waitForTimeout(2500);
const reloaded=await st();
assert.match(reloaded.msg,/reloaded from the start/,'the card says the reload could not jump back ('+reloaded.msg+')');
assert.match(reloaded.pos,/Last good position/,'so the position line still names the position it could not reach ('+reloaded.pos+')');
assert.doesNotMatch(reloaded.pos,/has not played yet/,'rather than saying the source never played, under a sentence that says it did');
console.log('round 8617 ok, console errors:',errors.length);
});
