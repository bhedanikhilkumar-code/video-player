const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5589-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// The failure line tells the user to retry this source, but Retry lives inside the recovery
// card and the card starts closed: the advice pointed at a control that was not on screen.
// Round 5589.
await c.route('**/__fail5589.mp4',r=>r.fulfill({status:500,body:''}));
const cardOpen=()=>p.evaluate(()=>document.getElementById('localRecovery346').open);
assert.equal(await cardOpen(),false,'the card starts closed');
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5589.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(400);
assert.equal(await cardOpen(),true,'a failed source opens the recovery card');
assert.ok(await p.locator('#recoveryRetry346').isVisible(),'so the Retry button the line points at is on screen');
const msg=await p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
assert.ok(/retry this source|could not be played/i.test(msg),'the line still tells the user what to do ('+JSON.stringify(msg)+')');
await c.route('**/__ok5589.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await p.evaluate(()=>document.getElementById('localRecovery346').open=false);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok5589.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.waitForTimeout(500);
assert.equal(await cardOpen(),false,'a source that loads does not force the card open');
assert.deepEqual(errors,[]);
console.log('PASS a failed source opens the recovery card so the Retry it points at is on screen');
});
