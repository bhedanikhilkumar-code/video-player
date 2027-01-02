const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8605: a queued link that played and then lost its transfer was described as one that "could not
// play" - on the queue card and on the player's own line - while the recovery card beside them said it
// stopped partway. Round 5562 made exactly this distinction for a direct link ("a transfer that ends before
// the file does is not a format problem and not a bad address. The video played and then stopped"), and the
// queued-link wording took precedence over it, so the two surfaces described one event two ways and the
// queue card denied playback that had already happened. A queued link that played now says it stopped
// partway; one that never played keeps "could not play".
const assert=require('node:assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8605-'));
const long=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',long]);
const buf=fs.readFileSync(long);
await c.route('**/stopped.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:buf.subarray(0,Math.floor(buf.length*0.55))}));
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>nope</html>'}));
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(400);};
const read=()=>p.evaluate(()=>({
  queue:document.getElementById('mediaQueueMsg347').textContent.trim(),
  player:document.getElementById('lpSessionMsg').textContent.trim(),
  recovery:document.getElementById('mediaQueueRecoveryMsg349').textContent.trim(),
  err:document.getElementById('lpVideo').error?document.getElementById('lpVideo').error.code:null,
  hasplayed:document.getElementById('lpVideo').dataset.hasplayed||null}));
await add('https://q.test/stopped.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const stopped=await read();
assert.equal(stopped.err,3,'the transfer really ended mid-playback (media error '+stopped.err+')');
assert.equal(stopped.hasplayed,'yes','and the link really played first');
assert.match(stopped.queue,/stopped partway/,'the queue card says it stopped partway rather than denying it played ('+stopped.queue+')');
assert.doesNotMatch(stopped.queue,/could not play/,'and does not say it could not play');
assert.match(stopped.player,/stopped partway/,'the player line says the same ('+stopped.player+')');
assert.doesNotMatch(stopped.player,/could not play/,'and does not say it could not play');
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(300);
await add('https://q.test/gone.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const gone=await read();
assert.equal(gone.hasplayed,'no','the second link never played');
assert.match(gone.queue,/could not play/,'so the queue card still says it could not play ('+gone.queue+')');
assert.match(gone.player,/could not play/,'and so does the player line ('+gone.player+')');
console.log('round 8605 ok, console errors:',errors.length);
});
