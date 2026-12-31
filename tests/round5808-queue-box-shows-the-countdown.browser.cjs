const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5808: with automatic next and skip on, a failed queued link starts an 8 second countdown
// before the next row opens - and nothing on screen counted. The queue box, which is where a person
// looking at the list is, kept the plain failure line, so the skip arrived without warning. The box
// now counts the same seconds the skip uses (its own skipDue, not a second clock) and stops saying
// so when the countdown stops.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-count5808-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__bad5808.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5808.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const qmsg=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5808.mp4',name:'bad'},{url:o+'/__good5808.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{const b=document.getElementById('mediaQueueAuto347');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>{const b=document.getElementById('mediaQueueSkip349');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForFunction(()=>/Skipping/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
const first=await qmsg();
const n1=Number((first.match(/(\d+)\s*sec/)||[])[1]);
assert.ok(n1>=1&&n1<=8,'the box names the seconds left ('+JSON.stringify(first)+')');
await p.waitForTimeout(1400);
const second=await qmsg();
const n2=Number((second.match(/(\d+)\s*sec/)||[])[1]);
assert.ok(n2<n1,'the number counts down ('+JSON.stringify(second)+' after '+JSON.stringify(first)+')');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return /good5808/.test(v.currentSrc||'')&&v.readyState>=2;},null,{timeout:20000});
await p.waitForTimeout(700);
assert.ok(!/Skipping/.test(await qmsg()),'the sentence is gone once the next row opened ('+JSON.stringify(await qmsg())+')');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForFunction(()=>/Skipping/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
await p.evaluate(()=>{const b=document.getElementById('mediaQueueSkip349');b.checked=false;b.dispatchEvent(new Event('change'));});
await p.waitForTimeout(700);
assert.ok(!/Skipping/.test(await qmsg()),'a cancelled countdown stops saying it will skip ('+JSON.stringify(await qmsg())+')');
assert.deepEqual(errors,[]);
console.log('PASS the queue box counts the skip down and stops when it stops');
});
