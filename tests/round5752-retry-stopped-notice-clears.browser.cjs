const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5752-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.











// Pressing Retry and then choosing another file leaves the card saying "Retry stopped because the
// source changed." for good - on a source that is now loaded and ready. The notice belongs to the
// moment of the change; once the new source is ready the card should show what is actually true.
// Round 5752.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
await c.route('**/__slow5752.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5752.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5752.mp4');
await c.route('**/__slow5752.mp4',async r=>{await new Promise(z=>setTimeout(z,20000));return r.fulfill({status:200,contentType:'video/mp4',body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(1000);
fs.writeFileSync('/tmp/good5752.mp4',full);
await p.setInputFiles('#lpFile','/tmp/good5752.mp4');
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.waitForTimeout(600);
assert.ok(!/source changed/i.test(await card()),'the card stops describing the abandoned retry once the new source is ready, got: '+await card());
assert.equal(await card(),await p.evaluate(k=>T(k),'Ready to play'),'and says what is true of the new source');
assert.deepEqual(errors,[]);
console.log('PASS the retry-stopped notice clears once the new source is ready');
});
