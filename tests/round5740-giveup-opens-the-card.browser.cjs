const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5740-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.










// The give-up line says "retry it", and Retry lives in the card, which the user can have closed
// while the retry was running - the same trap rounds 5589 and 5736 fixed for the other lines.
// Round 5740.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const open=()=>p.evaluate(()=>document.getElementById('localRecovery346').open);
await c.route('**/__slow5740.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5740.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5740.mp4');
await c.route('**/__slow5740.mp4',async r=>{await new Promise(z=>setTimeout(z,30000));return r.fulfill({status:200,contentType:'video/mp4',body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(600);
await p.evaluate(()=>{document.getElementById('localRecovery346').open=false;});
await p.waitForTimeout(400);
assert.equal(await open(),false,'the card is closed while the retry runs');
await p.waitForFunction(()=>/did not become ready/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:25000});
await p.waitForTimeout(400);
assert.equal(await open(),true,'the give-up opens the card its advice points at');
assert.equal(await p.evaluate(()=>document.getElementById('recoveryRetry346').disabled),false,'and Retry is usable again');
assert.ok(/did not become ready/i.test(await card()),'the give-up line is still the one on screen');
assert.deepEqual(errors,[]);
console.log('PASS the give-up opens the card so the Retry it names is on screen');
});
