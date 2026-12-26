const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8610: when a failed queued link starts its eight-second countdown, the queue card says so and the
// recovery card holds the control that stops it - "Stay on this media link". That card was collapsed, so the
// cancel existed and could not be reached in the eight seconds it had: a keyboard user could not focus a
// control inside a closed <details> at all, and nobody could click what they could not see. The card now opens
// when a countdown starts, the same way the player card opens for the failure that points at it.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8610-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:buf}));
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const cardOpen=()=>p.evaluate(()=>document.getElementById('mediaQueueRecovery349').open);
const rec=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
await setOpt('mediaQueueSkip349',true); await setOpt('mediaQueueAuto347',true);
assert.equal(await cardOpen(),false,'nothing has failed yet, so the app does not open the card by itself');
await add('https://q.test/gone.mp4'); await add('https://q.test/good.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForFunction(()=>/Next media link in/.test(document.getElementById('mediaQueueRecoveryMsg349').textContent),null,{timeout:20000});
assert.equal(await cardOpen(),true,'the countdown opens the card that holds its cancel ('+(await rec())+')');
const focused=await p.evaluate(()=>{const b=document.getElementById('mediaQueueStay349');b.focus();return document.activeElement===b;});
assert.equal(focused,true,'the Stay control can take focus while the countdown runs');
await p.evaluate(()=>document.getElementById('mediaQueueStay349').click());
await p.waitForTimeout(400);
assert.match(await rec(),/Media recovery cancelled\. The source will not change\./,'pressing it cancels the skip ('+await rec()+')');
await p.waitForTimeout(9000);
const cur=await p.evaluate(()=>(document.getElementById('lpVideo').currentSrc||'').split('/').pop());
assert.equal(cur,'gone.mp4','and nothing advanced after the cancel ('+cur+')');
console.log('round 8610 ok, console errors:',errors.length);
});
