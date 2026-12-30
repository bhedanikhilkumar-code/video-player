const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5759-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.















// The card's countdown was its own timer. If the player ends a retry for any other reason, the
// attribute goes back to "none" while the card kept counting to a give-up for a retry that no
// longer existed. Round 5759.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const attr=()=>p.evaluate(()=>document.getElementById('lpVideo').dataset.retrystate);
await c.route('**/__slow5759.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5759.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5759.mp4');
await c.route('**/__slow5759.mp4',async r=>{await new Promise(z=>setTimeout(z,30000));return r.fulfill({status:200,contentType:'video/mp4',body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(1200);
assert.equal(await attr(),'pending','the player says a retry is running');
assert.ok(/sec left/.test(await card()),'and the card counts it, got: '+await card());
await p.evaluate(()=>{document.getElementById('lpVideo').dataset.retrystate='none';});
await p.waitForTimeout(600);
assert.ok(!/sec left/.test(await card()),'the card stops counting once the player ends the retry, got: '+await card());
assert.ok(!/reloading this source/i.test(await card()),'and stops claiming a reload, got: '+await card());
await p.waitForTimeout(3000);
assert.ok(!/did not become ready/i.test(await card()),'no give-up fires later for the dead retry, got: '+await card());
assert.deepEqual(errors,[]);
console.log('PASS the card countdown follows the player retry state');
});
