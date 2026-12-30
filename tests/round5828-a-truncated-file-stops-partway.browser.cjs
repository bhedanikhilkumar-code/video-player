const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5828: a file that plays and then fails partway is the case the has-played contract exists for
// (rounds 7596 and 5792). Both surfaces must say it stopped partway and point at the copy, not at the
// format or the address, the card must show the last good position it actually reached, and the retry
// must put the source back at that position rather than at zero.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-trunc5828-'));
const full=path.join(dir,'full.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','35','-c:a','aac','-movflags','+faststart','-y',full]);
const buf=fs.readFileSync(full);
const cut=path.join(dir,'truncated.mp4');
fs.writeFileSync(cut,buf.subarray(0,Math.floor(buf.length*0.5)));
const card=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const line=()=>p.evaluate(()=>document.getElementById('lpSessionMsg').textContent.trim());
await p.setInputFiles('#lpFile',[cut]);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.currentTime>2;},null,{timeout:15000});
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').dataset.hasplayed),'yes','a source that produced a frame is marked as played');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error;},null,{timeout:20000});
await p.waitForTimeout(400);
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').error.code),3,'the failure is a decode failure at the cut');
const c1=await card(), l1=await line();
assert.match(c1,/This source stopped partway\. The file looks damaged or incomplete, so try another copy/,'the card names the copy as the fix');
assert.match(l1,/This file stopped partway\. It looks damaged or incomplete/,'the player line agrees');
const pos=await p.evaluate(()=>document.getElementById('recoveryPosition346').textContent.trim());
const m=pos.match(/(\d+):(\d+)/)||[];
const lastGood=Number(m[1]||0)*60+Number(m[2]||0);
assert.ok(lastGood>2,'the card shows the position it reached, not 0:00 ('+pos+')');
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/Source reloaded/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:8000});
const at=await p.evaluate(()=>document.getElementById('lpVideo').currentTime);
assert.ok(Math.abs(at-lastGood)<1.5,'the retry puts the source back at the last good position ('+pos+' vs '+at.toFixed(1)+')');
});
