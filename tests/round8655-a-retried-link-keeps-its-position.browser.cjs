const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8655: a retried link keeps the position playback reached. 8654 made the card name where playback happened
// rather than where it broke; this asks the same of the retry path, which is the one place the element's clock goes
// back to zero on purpose. A reload starts this load at 0, so a card reading the clock would say the source had never
// played - the exact contradiction 8617 fixed. Measured first and it holds: through a reload that then fails, the card
// keeps "Last good position" at the place playback reached, with the reload's own sentence above it.
// Falsified with: the retry clearing the position it had (the natural regression) - step 2 goes red.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8655-'));
const long=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15:duration=10','-f','lavfi','-i','sine=frequency=440:duration=10','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',long]);
const buf=fs.readFileSync(long);
let serve=1;   // 1: a transfer that ends early; 2: the reload gets nothing at all
await c.route('**/stop8655.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:serve===1?buf.subarray(0,Math.floor(buf.length*0.55)):Buffer.alloc(0)}));
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {cardPos:t('recoveryPosition346'),cardMsg:t('recoveryMsg346'),session:t('lpSessionMsg'),
    t:Math.round((v.currentTime||0)*10)/10,err:v.error?v.error.code:null};
});
await p.fill('#lpLinkIn303','https://q.test/stop8655.mp4');
await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());
await p.waitForTimeout(400);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(1200);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(600);
const stopped=await st();
assert.equal(stopped.err,3,'the transfer really ended mid-playback ('+stopped.err+')');
assert.match(stopped.cardPos,/Last good position: 0:0[3-6]/,'the card names where playback reached ('+stopped.cardPos+')');
assert.match(stopped.cardMsg,/stopped partway/,'and says it stopped ('+stopped.cardMsg+')');
const reached=stopped.cardPos;
// The reload starts this load at 0 and then fails: the position is a fact about the source, not about this load.
serve=2;
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(3000);
const reloaded=await st();
assert.match(reloaded.cardMsg,/reload failed/i,'the card says the reload failed ('+reloaded.cardMsg+')');
assert.equal(reloaded.cardPos,reached,'and still names the place playback reached, not the reload\'s zero ('+reloaded.cardPos+')');
assert.doesNotMatch(reloaded.cardPos,/has not played yet/,'it does not deny playback that happened before the reload');
assert.ok(reloaded.t<2,'the reload really did start this load at the beginning ('+reloaded.t+')');
console.log('round 8655 ok, console errors:',errors.length);
});
