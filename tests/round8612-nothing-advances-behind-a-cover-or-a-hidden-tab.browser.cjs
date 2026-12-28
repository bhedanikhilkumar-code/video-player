const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8612: the recovery card promises "Nothing advances behind a privacy cover, while this tab is hidden,
// after sleep stops playback, or beyond the last link." Two of those four are states a person can put the app
// in right now, so this pins both end to end: arm the eight-second countdown, then cover the screen (the app's
// own privacy cover chip), and separately hide the tab, and require in each case that the countdown stops,
// that the card says the recovery is cancelled, and that nothing opens in the ten seconds that follow.
// Pinned rather than fixed: both clauses are kept today. What it protects is the pair of assertions that would
// go red the moment a countdown kept ticking behind a cover the card says it never advances behind.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8612-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const buf=fs.readFileSync(f);
await c.route('**/gone.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'<html>no</html>'}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:buf}));
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const rec=()=>p.evaluate(()=>document.getElementById('mediaQueueRecoveryMsg349').textContent.trim());
const cur=()=>p.evaluate(()=>(document.getElementById('lpVideo').currentSrc||'').split('/').pop());
const arm=async()=>{
  await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;document.getElementById('mediaQueueRecovery349').open=true;});
  await p.evaluate(()=>document.getElementById('mediaQueueClear347').click()); await p.waitForTimeout(250);
  await add('https://q.test/gone.mp4'); await add('https://q.test/good.mp4');
  await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
  await p.waitForFunction(()=>/Next media link in/.test(document.getElementById('mediaQueueRecoveryMsg349').textContent),null,{timeout:20000});
};
await setOpt('mediaQueueSkip349',true); await setOpt('mediaQueueAuto347',true);
await arm();
assert.equal(await cur(),'gone.mp4','the failed link is still the source before the cover goes on');
await p.evaluate(()=>document.getElementById('privBtn269').click());
await p.waitForTimeout(400);
assert.equal(await p.evaluate(()=>!!document.querySelector('#privOv269[open]')),true,'the privacy cover is really up');
assert.match(await rec(),/Media recovery cancelled/,'the countdown stops rather than counting behind the cover ('+await rec()+')');
await p.waitForTimeout(10000);
assert.equal(await cur(),'gone.mp4','and nothing opened in the ten seconds behind the cover');
await p.evaluate(()=>document.querySelector('#privOv269').click());
await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>!!document.querySelector('#privOv269[open]')),false,'the cover is off again');
await p.waitForTimeout(9000);
assert.equal(await cur(),'gone.mp4','and showing the screen again does not resurrect the stale countdown');
assert.match(await rec(),/Media recovery cancelled/,'the card still says the recovery was cancelled ('+await rec()+')');
// The tab hidden. The harness runs headless, so the page cannot be backgrounded for real; the app reads
// document.hidden, so the state it reads is what this sets, and the same visibilitychange it listens for.
await arm();
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'hidden'});document.dispatchEvent(new Event('visibilitychange'));});
await p.waitForTimeout(400);
assert.match(await rec(),/Media recovery cancelled/,'a hidden tab stops the countdown too ('+await rec()+')');
await p.waitForTimeout(10000);
assert.equal(await cur(),'gone.mp4','and nothing opened while the tab was hidden');
await p.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'));});
await p.waitForTimeout(9000);
assert.equal(await cur(),'gone.mp4','and becoming visible again does not resume a stale countdown');
console.log('round 8612 ok, console errors:',errors.length);
});
