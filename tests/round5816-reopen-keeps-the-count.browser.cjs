const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5816: both countdowns live inside panels a person can close, and closing a panel mid-count
// must not restart the seconds. The queue box counts the skip the player already scheduled and the
// recovery card counts the player's own retry deadline, so a reopen has to show the number the clock
// has reached - not a fresh start, which would promise eight more seconds that will not happen.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-reopen5816-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__bad5816.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5816.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
let slow=0;
await c.route('**/__slow5816.mp4',async r=>{slow++;if(slow===1)return r.fulfill({status:500,body:''});await new Promise(s=>setTimeout(s,9000));return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
const qmsg=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const cmsg=()=>p.evaluate(()=>document.getElementById('recoveryMsg346').textContent.trim());
const secs=t=>Number((t.match(/(\d+)\s*sec/)||[])[1]);
const org=await p.evaluate(()=>location.origin);
// The queue box's skip countdown.
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5816.mp4',name:'bad'},{url:o+'/__good5816.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{['mediaQueueAuto347','mediaQueueSkip349'].forEach(id=>{const b=document.getElementById(id);if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForFunction(()=>/Skipping to the next queued link in \d+ sec/.test(document.getElementById('mediaQueueMsg347').textContent),null,{timeout:6000});
const box1=await qmsg();
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.waitForTimeout(2000);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.waitForTimeout(150);
const box2=await qmsg();
assert.match(box2,/Skipping to the next queued link in \d+ sec/,'the box still counts the skip after the card is reopened');
assert.ok(secs(box2)<secs(box1),'the reopen shows the seconds the skip has actually reached ('+box1+' -> '+box2+'), not a fresh count');
await p.waitForFunction(()=>/good5816/.test(document.getElementById('lpVideo').currentSrc||'')&&document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
// The recovery card's retry countdown.
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__slow5816.mp4',name:'slow'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error&&/slow5816/.test(document.getElementById('lpVideo').currentSrc||''),null,{timeout:20000});
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/Reloading this source\.\.\. \(\d+ sec left\)/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:6000});
const card1=await cmsg();
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.waitForTimeout(3000);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=true;});
await p.waitForTimeout(150);
const card2=await cmsg();
assert.match(card2,/Reloading this source\.\.\. \(\d+ sec left\)/,'the card still counts the retry after it is reopened');
assert.ok(secs(card2)<=secs(card1)-3,'the reopen shows the retry time actually left ('+card1+' -> '+card2+'), not a fresh 15');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=2&&!v.error;},null,{timeout:25000});
await p.waitForFunction(()=>/Source reloaded/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:6000});
});
