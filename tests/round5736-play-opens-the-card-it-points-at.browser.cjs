const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5736-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.







// Round 5732's "Use Retry to reload it." told the user to press a button that lives in the card,
// while the card could be closed at that moment - the same trap round 5589 fixed for the failure
// line. Pressing Play on a source that still cannot play opens the card. Round 5736.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const open=()=>p.evaluate(()=>document.getElementById('localRecovery346').open);
await c.route('**/__fail5736.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__fail5736.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(500);
await p.evaluate(()=>document.getElementById('recoveryCancel346').click());
await p.waitForTimeout(300);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.waitForTimeout(300);
assert.equal(await open(),false,'the card is closed before Play');
await p.locator('#lpPlayPauseBtn').click();
await p.waitForTimeout(700);
assert.ok(/still cannot play/i.test(await card()),'the line says the source still cannot play, got: '+await card());
assert.equal(await open(),true,'and the card with the Retry it names is on screen');
assert.equal(await p.evaluate(()=>document.getElementById('recoveryRetry346').disabled),false,'Retry is usable');
assert.deepEqual(errors,[]);
console.log('PASS pressing Play on a source that cannot play opens the card its advice points at');
});
