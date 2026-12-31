const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5748-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.











// The recovery card's own line said "Ready to play" while the video was playing - a state that
// reads as "nothing is happening yet" and is simply false once playback starts. Round 5748.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
await c.route('**/__ok5748.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok5748.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await card(),await p.evaluate(k=>T(k),'Ready to play'),'a loaded source that is not playing is ready to play');
await p.locator('#lpPlayPauseBtn').click();
await p.waitForTimeout(1200);
assert.equal(await p.evaluate(()=>!document.getElementById('lpVideo').paused),true,'the video really is playing');
assert.equal(await card(),await p.evaluate(k=>T(k),'Playing this source.'),'the card says it is playing, got: '+await card());
await p.locator('#lpPlayPauseBtn').click();
await p.waitForTimeout(800);
assert.equal(await card(),await p.evaluate(k=>T(k),'Ready to play'),'and back to ready when paused, got: '+await card());
assert.deepEqual(errors,[]);
console.log('PASS the recovery card follows play and pause');
});
