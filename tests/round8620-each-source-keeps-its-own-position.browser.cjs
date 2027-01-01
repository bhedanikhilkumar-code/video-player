const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8620: every source keeps its own remembered position, not just the last one that played.
// The card remembered one source at a time, so after a second link played and failed, going back to the first
// read "This source has not played yet" about a link that had played and stopped at 0:04 a minute earlier -
// a false statement about the source on screen, and the second time the card reported on that same link.
// The states driven here, two links whose transfers are cut at different points so their positions differ:
//   1. the first link plays, dies at ~5s, and the line names ~0:04;
//   2. the second link plays, dies later at ~7s, and the line names its own ~0:07, not the first link's number;
//   3. back to the first link: the line must name ~0:04 again rather than claim it has never played, and the
//      player must not be moved to either remembered position.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8620-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
const cut=f=>buf.subarray(0,Math.floor(buf.length*f));
await c.route('**/one.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:cut(0.55)}));
await c.route('**/two.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:cut(0.78)}));
const st=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {pos:document.getElementById('recoveryPosition346').textContent.trim(),
    msg:document.getElementById('recoveryMsg346').textContent.trim(),
    t:Math.round((v.currentTime||0)*10)/10,
    dur:Number.isFinite(v.duration)?Math.round(v.duration*10)/10:null,
    err:v.error?v.error.code:null};});
const seconds=pos=>{const m=pos.match(/0:(\d\d)/);return m?Number(m[1]):null;};
const play=async(url)=>{await p.evaluate(u=>window.vpPlayUrl(u),url);await p.waitForTimeout(900);
  await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});};
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await play('https://q.test/one.mp4');
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const first=await st();
assert.equal(first.err,3,'the first link plays then loses its transfer');
assert.match(first.pos,/Last good position: 0:0[3-5]/,'the first link names where it stopped ('+first.pos+')');
await play('https://q.test/two.mp4');
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const second=await st();
assert.equal(second.err,3,'the second link plays then loses its transfer');
assert.match(second.pos,/Last good position: 0:0[6-8]/,'the second link names its own position ('+second.pos+')');
assert.ok(seconds(second.pos)-seconds(first.pos)>=2,'and it is a different position from the first link ('+first.pos+' vs '+second.pos+')');
await p.evaluate(()=>window.vpPlayUrl('https://q.test/one.mp4'));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=1;},null,{timeout:15000});
await p.waitForTimeout(500);
const back=await st();
assert.doesNotMatch(back.pos,/has not played yet/,'the first link is not called never-played after another link played ('+back.pos+')');
assert.match(back.pos,/Last good position: 0:0[3-5]/,'it names the position it stopped at ('+back.pos+')');
assert.ok(back.t<0.5,'and the player was not moved to it ('+back.t+'s)');
console.log('round 8620 ok, console errors:',errors.length);
});
