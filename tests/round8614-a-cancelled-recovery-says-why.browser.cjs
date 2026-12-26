const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8614: "Media recovery cancelled. The source will not change." was true in every state that stops a
// countdown, and useless in most of them. Four things can stop a recovery and each has a different remedy - take
// the cover off, come back to the tab, the sleep timer did its job, or there is no following link - so the
// sentence now names which one it was. Someone who comes back to a cancelled recovery twenty minutes later
// cannot be expected to remember which of those happened, and the sentence they read has to tell them.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8614-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:buf}));
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const rec=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
const arm=async()=>{
  await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;document.getElementById('mediaQueueRecovery349').open=true;});
  await p.evaluate(()=>document.getElementById('mediaQueueClear347').click()); await p.waitForTimeout(250);
  await add('https://q.test/gone.mp4'); await add('https://q.test/good.mp4');
  await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
  await p.waitForFunction(()=>/Next media link in/.test(document.getElementById('mediaQueueRecoveryMsg349').textContent),null,{timeout:20000});
};
await setOpt('mediaQueueSkip349',true); await setOpt('mediaQueueAuto347',true);
// 1. the privacy cover
await arm();
await p.evaluate(()=>document.getElementById('privBtn269').click());
await p.waitForTimeout(500);
assert.match(await rec(),/cancelled\. The screen is covered/,'the sentence names the cover ('+await rec()+')');
await p.evaluate(()=>document.querySelector('#privOv269').click());
await p.waitForTimeout(400);
// 2. a hidden tab
await arm();
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
await p.waitForTimeout(500);
assert.match(await rec(),/cancelled\. The tab is hidden/,'the sentence names the hidden tab ('+await rec()+')');
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'));});
await p.waitForTimeout(400);
// 3. the sleep timer: the flag the sleep timer sets is what the countdown reads, so this is that flag.
await arm();
await p.evaluate(()=>{window.__vpSleepStopped300=true;});
await p.waitForTimeout(800);
assert.match(await rec(),/cancelled\. The sleep timer stopped playback/,'the sentence names the sleep timer ('+await rec()+')');
await p.evaluate(()=>{window.__vpSleepStopped300=false;});
// 4. the person choosing to stay is their own action and keeps the plain wording.
await arm();
await p.evaluate(()=>document.getElementById('mediaQueueStay349').click());
await p.waitForTimeout(400);
assert.match(await rec(),/^Media recovery cancelled\. The source will not change\.$/,'choosing to stay keeps the plain sentence ('+await rec()+')');
console.log('round 8614 ok, console errors:',errors.length);
});
