const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5730-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.




// Round 5650 takes the give-up line back when a slow source finally arrives, but that arrival
// never ran the restore step, so the player sat at 0:00 while the card said the source had
// reloaded and the position line still showed where the user had been. Round 5730.
await c.route('**/__part5730.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part}));
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__part5730.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.currentTime>1;},null,{timeout:15000});
await p.waitForTimeout(300);
const was=await p.evaluate(()=>document.getElementById('lpVideo').currentTime);
assert.ok(was>1,'the source played before it stopped ('+was+')');
await p.unroute('**/__part5730.mp4');
await c.route('**/__part5730.mp4',async r=>{await new Promise(z=>setTimeout(z,16000));return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/did not become ready/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:25000});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=1,null,{timeout:20000});
await p.waitForTimeout(900);
const now=await p.evaluate(()=>document.getElementById('lpVideo').currentTime);
assert.ok(now>1,'the late arrival puts the user back where they were, got '+now.toFixed(2)+' card: '+await card());
assert.deepEqual(errors,[]);
console.log('PASS a late arrival puts the position back, not just the line');
});
