const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8622: a link that answered with no bytes is not a link that could not be played.
// The player's own line has named the empty body since 8608, but the recovery card under it still said
// "This link could not be played. The host may also block playback on other sites. Check the address, then
// retry this source." - blaming the format and the host's other-site rules for a host that answered 200 with
// nothing, and telling the person to retry a request the app has already watched answer with nothing, next to
// a live Retry button. The card named the empty body, and the Retry was disabled with that reason stated - the shape
// 5576 had established for an empty file on disk.
// Round 8676 reversed the Retry half of that, and the reversal is the interesting part: 8622 believed a host that
// answered with nothing would answer with nothing again, so the press could not change anything. That is true of a
// file on disk (8673 measured a picked File is a snapshot) and false of a link, where the bytes behind an address can
// change - which is why a link keeps a Retry at all. Measured: the same address served a playable file on the second
// ask. So the line names the retry now instead of pointing past it, and the Retry is live. What 8622 was right about
// stays: the card does not blame the host's other-site rules for an empty body.
// States driven: a link that answers 200 with a zero-byte body, then a link whose transfer is cut mid-file -
// the cut file must keep its own wording and its Retry, so this cannot become "disable Retry on failure".
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8622-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','10','-f','lavfi','-i','sine=frequency=440','-t','10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/empty.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','content-length':'0','cache-control':'no-store'},body:''}));
await c.route('**/cut.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
const st=()=>p.evaluate(()=>{const v=document.getElementById('lpVideo');
  return {src:(v.currentSrc||v.src||'').split('/').pop(),
    pos:document.getElementById('recoveryPosition346').textContent.trim(),
    msg:document.getElementById('recoveryMsg346').textContent.trim(),
    line:(document.getElementById('lpSessionMsg')||{}).textContent||'',
    retry:document.getElementById('recoveryRetry346').disabled?'off':'on',
    t:Math.round((v.currentTime||0)*10)/10,err:v.error?v.error.code:null,empty:v.dataset.empty8608||''};});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>window.vpPlayUrl('https://q.test/empty.mp4'));
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(700);
const empty=await st();
assert.equal(empty.empty,'1','the app knows the body came back empty');
assert.match(empty.line,/came back empty/,'the player line names the empty body ('+empty.line+')');
assert.match(empty.msg,/came back empty/,'and so does the card ('+empty.msg+')');
assert.doesNotMatch(empty.msg,/host may also block/,'the card does not blame the host\'s other-site rules ('+empty.msg+')');
assert.match(empty.msg,/then retry this source/,'and names the retry that is live beside it ('+empty.msg+')');
assert.equal(empty.retry,'on','the Retry is live because a host can answer differently (8676) ('+empty.retry+')');
assert.match(empty.pos,/has not played yet/,'and no position is claimed for a link that never played ('+empty.pos+')');
await p.evaluate(()=>window.vpPlayUrl('https://q.test/cut.mp4'));
await p.waitForTimeout(900);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const cut=await st();
assert.equal(cut.err,3,'the cut file plays and then loses its transfer');
assert.match(cut.msg,/stopped partway/,'a cut file keeps its own wording ('+cut.msg+')');
assert.equal(cut.retry,'on','and keeps its Retry ('+cut.retry+')');
assert.match(cut.pos,/Last good position: 0:0[3-9]/,'with the position it reached ('+cut.pos+')');
console.log('round 8622 ok, console errors:',errors.length);
});
