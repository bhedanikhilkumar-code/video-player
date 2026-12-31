const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8613: the last clause of the recovery card's promise that a person can put the app into is "after sleep
// stops playback". The sleep timer's "stop at end of this video" sets a flag the queue's own ended handler
// reads before it decides to open the next link, and the local player clears it on the same event - so the
// order of those three listeners is what makes the promise true. This pins the outcome end to end rather than
// the mechanism: with two queued links, automatic next and the skip countdown both on, and the sleep timer set,
// the first link playing to its end must not open the second, and the sleep line must say it stopped.
// "Beyond the last link" is pinned by rounds 5770 and 5823 and is not repeated here.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8613-'));
const mk=n=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=12','-f','lavfi','-i','sine=frequency=440','-t','3','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const a=mk('one.mp4'), b=mk('two.mp4');
const A=fs.readFileSync(a), B=fs.readFileSync(b);
await c.route('**/one.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:A}));
await c.route('**/two.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none'},body:B}));
const setOpt=(id,on)=>p.evaluate(([id,on])=>{const b=document.getElementById(id);if(b&&b.checked!==on){b.checked=on;b.dispatchEvent(new Event('change'));}},[id,on]);
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
const cur=()=>p.evaluate(()=>(document.getElementById('lpVideo').currentSrc||'').split('/').pop());
const sleepLabel=()=>p.evaluate(()=>document.getElementById('sleepLabel').textContent.trim());
await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;});
await setOpt('mediaQueueSkip349',true); await setOpt('mediaQueueAuto347',true);
// The sleep control only accepts a setting while something is loaded, so a local file sets it up.
await p.setInputFiles('#lpFile',[a]); await p.waitForTimeout(1200);
await p.evaluate(()=>document.getElementById('sleepEndBtn').click());
await p.waitForTimeout(300);
assert.match(await sleepLabel(),/Stops at the end of this video/,'the sleep timer is set ('+await sleepLabel()+')');
await p.evaluate(()=>document.getElementById('lpClose').click());
await p.waitForTimeout(400);
await add('https://q.test/one.mp4'); await add('https://q.test/two.mp4');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:20000});
await p.waitForTimeout(2500);
assert.equal(await cur(),'one.mp4','the link that ended is still the source: the next queued link did not open ('+await cur()+')');
assert.match(await sleepLabel(),/Stopped at the end of the video \(sleep timer\)/,'and the sleep line says why it stopped ('+await sleepLabel()+')');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').paused),true,'nothing is playing after the sleep stop');
console.log('round 8613 ok, console errors:',errors.length);
});
