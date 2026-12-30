const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8619: the remembered position is shown only when it is a place in the file on screen.
// A source that plays and then loses its transfer is remembered at where it stopped (8617). Re-open the same
// address and the host may now serve a shorter, different file - the card then read "Last good position: 0:04"
// for a 3 second file, naming a place that does not exist in what is playing, which is the one thing a person
// cannot check from the card. The memory is about the address, not the bytes behind it, so the line may only
// use it while it still fits the file the element has.
// The states driven here, all from a link whose transfer is cut mid-file:
//   1. the cut file itself: it plays, dies at ~5s, and the line names ~0:04 - the 8617 case must keep working;
//   2. the same address now serving a 3s file: the line must not name a position past the end of it, and the
//      player must not be moved to that position;
//   3. the retry after that: it reloads from the start and does not claim it jumped back to a place this file
//      does not have.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8619-'));
const clip=(name,secs)=>{const f=path.join(dir,name);
  cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t',String(secs),'-f','lavfi','-i','sine=frequency=440','-t',String(secs),'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
  return fs.readFileSync(f);};
const long=clip('long.mp4',10), short=clip('short.mp4',3);
let serveLong=true;
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},
  body:serveLong?long.subarray(0,Math.floor(long.length*0.55)):short}));
const st=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {pos:document.getElementById('recoveryPosition346').textContent.trim(),
    msg:document.getElementById('recoveryMsg346').textContent.trim(),
    t:Math.round((v.currentTime||0)*10)/10,
    dur:Number.isFinite(v.duration)?Math.round(v.duration*10)/10:null,
    err:v.error?v.error.code:null};});
const seconds=pos=>Number((pos.match(/0:(\d\d)/)||[])[1]);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>window.vpPlayUrl('https://q.test/cut.mp4'));
await p.waitForTimeout(900);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForTimeout(1500);
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const failed=await st();
assert.equal(failed.err,3,'the cut file plays then loses its transfer');
assert.match(failed.pos,/Last good position: 0:0[3-9]/,'the cut file still reports where it stopped ('+failed.pos+')');
assert.ok(failed.dur!==null&&failed.dur>5,'and that position is inside the file the element has ('+failed.dur+'s)');
serveLong=false;
await p.evaluate(()=>window.vpPlayUrl('https://q.test/other.mp4'));
await p.waitForTimeout(700);
await p.evaluate(()=>window.vpPlayUrl('https://q.test/cut.mp4'));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=1&&Number.isFinite(v.duration);},null,{timeout:15000});
await p.waitForTimeout(400);
const shorter=await st();
assert.ok(shorter.dur!==null&&shorter.dur<=3.5,'the same address now serves a shorter file ('+shorter.dur+'s)');
assert.ok(shorter.t<0.5,'and playback was not moved to the old position ('+shorter.t+'s)');
assert.ok(!/Last good position/.test(shorter.pos),'the line names no position the file does not have ('+shorter.pos+')');
assert.doesNotMatch(shorter.pos,/0:0[3-9]/,'and specifically not the old 0:04 ('+shorter.pos+')');
await p.evaluate(()=>{const rt=document.getElementById('recoveryRetry346');if(rt&&!rt.disabled)rt.click();});
await p.waitForTimeout(2200);
const reloaded=await st();
assert.ok(reloaded.t<0.5,'the retry did not seek into a file that never played ('+reloaded.t+'s)');
assert.doesNotMatch(reloaded.msg,/would not jump back/,'and the card does not claim a jump it never attempted ('+reloaded.msg+')');
console.log('round 8619 ok, console errors:',errors.length);
});
