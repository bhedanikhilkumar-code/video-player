const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5802: a queued link that fails puts the queue advice on the player's line, the card and the
// queue box's own status line. Round 5588 clears the player's line when the queue opens the next
// link - but a successful Retry reloads the same link, so the queue box kept "This media link could
// not play. Choose another link or use Media queue recovery." while the link was loaded and ready.
// The auto-skip countdown is checked here too: it must not open the next row underneath a retry
// the user started.
// Round 7677: round 5808 (b961faa) put the skip countdown in this same box while a skip is armed, so with
// automatic next and skip on - which this test turns on to check the countdown does not steal a retry - the box
// shows "Skipping to the next queued link in 8 sec." rather than the plain failure line. The two sentences cannot
// both be in that box, so the guard accepts either before the retry and requires both gone after it; the number
// itself is pinned by round 5808's own test.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-qretry5802-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
let n=0;
await c.route('**/__slow5802.mp4',async r=>{ n++; if(n===1) return r.fulfill({status:500,body:''}); await new Promise(x=>setTimeout(x,11000)); return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}); });
await c.route('**/__good5802.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const qmsg=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const srcNow=()=>p.evaluate(()=>document.getElementById('lpVideo').currentSrc||'');
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__slow5802.mp4',name:'slow'},{url:o+'/__good5802.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{const b=document.getElementById('mediaQueueAuto347');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>{const b=document.getElementById('mediaQueueSkip349');if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(500);
const before=await qmsg();
assert.ok(/could not play/.test(before)||/Skipping to the next queued link in \d+ sec\./.test(before),'the queue box reports the failure, or the skip countdown that failure starts, while it is true ('+JSON.stringify(before)+')');
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:25000});
await p.waitForTimeout(700);
assert.ok(/slow5802/.test(await srcNow()),'the retry of the same link is what loaded, not the next row ('+JSON.stringify(await srcNow())+')');
const after=await qmsg();
assert.ok(!/could not play/.test(after)&&!/Skipping to the next queued link/.test(after),'the queue box stops reporting a failure that the retry fixed, and the countdown goes with it ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS the queue status clears after a successful retry and the countdown does not skip it');
});
