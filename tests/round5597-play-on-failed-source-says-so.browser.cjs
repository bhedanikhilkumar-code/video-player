const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5597-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.



// After a cancelled retry the source is still unplayable. Pressing Play then did nothing at all,
// and both surfaces kept saying "Retry cancelled. The source stays paused." - as if that were the
// state the user chose. Round 5597.
await c.route('**/__fail5597.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__ok5597.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const STILL='This source still cannot play. Use Retry to reload it.';
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5597.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(500);
await p.evaluate(()=>document.getElementById('recoveryCancel346').click());
await p.waitForTimeout(300);
assert.equal(await card(),'Retry cancelled. The source stays paused.','the cancel line is what it was');
await p.locator('#lpPlayPauseBtn').click();
await p.waitForTimeout(600);
assert.equal(await card(),await p.evaluate(k=>T(k),STILL),'the card says why Play did nothing');
assert.equal(await line(),await p.evaluate(k=>T(k),STILL),'and the player line agrees');
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').paused),true,'the video really is still not playing');
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok5597.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
// a healthy source still plays from the same button
await p.locator('#lpPlayPauseBtn').click();
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return !v.paused&&v.currentTime>0.2;},null,{timeout:10000});
assert.ok(!/still cannot play/i.test(await card()),'a working source gets no cannot-play line');
assert.deepEqual(errors,[]);
console.log('PASS pressing Play on a source that still cannot play says so and points at Retry');
});
