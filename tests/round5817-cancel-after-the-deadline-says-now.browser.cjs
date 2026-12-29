const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5817, second half: the skip's seconds can run out while a retry is still going. There is no
// number left to show then, and a zero or a negative countdown would be a promise the box cannot keep,
// so it says the skip is happening now and the skip fires on the next tick.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-now5817-'));
const f=path.join(dir,'c.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
let n=0;
await c.route('**/__slow5817.mp4',async r=>{n++;if(n===1)return r.fulfill({status:500,body:''});await new Promise(s=>setTimeout(s,9000));return r.fulfill({status:500,body:''});});
await c.route('**/__good5817.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const qmsg=()=>p.evaluate(()=>document.getElementById('mediaQueueMsg347').textContent.trim());
const secs=t=>Number((t.match(/(\d+)\s*sec/)||[])[1]);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__slow5817.mp4',name:'slow'},{url:o+'/__good5817.mp4',name:'good'}]),org);
await p.waitForTimeout(300);
await p.evaluate(()=>{['mediaQueueAuto347','mediaQueueSkip349'].forEach(id=>{const b=document.getElementById(id);if(b&&!b.checked){b.checked=true;b.dispatchEvent(new Event('change'));}});});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li')[0].querySelector('button').click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !!v.error&&/slow5817/.test(v.currentSrc||'');},null,{timeout:20000});
await p.waitForFunction(()=>{const m=document.getElementById('mediaQueueMsg347').textContent;return /Skipping to the next queued link in \d+ sec/.test(m)&&Number((m.match(/(\d+)\s*sec/)||[])[1])<=3;},null,{timeout:12000});
const before=await qmsg();
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(4000);
const out=await p.evaluate(()=>{document.getElementById('recoveryCancel346').click();return document.getElementById('mediaQueueMsg347').textContent.trim();});
assert.equal(out,'Skipping to the next queued link now.','with the time gone the box says it is skipping now, not a number ('+before+' -> '+out+')');
await p.waitForFunction(()=>/good5817/.test(document.getElementById('lpVideo').currentSrc||'')&&document.getElementById('lpVideo').readyState>=2,null,{timeout:6000});
});
