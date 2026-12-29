const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5756-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.













// After a cancelled retry the card said "Retry cancelled. The source stays paused." for good, while
// the player's link-wait watchdog changed its line ten seconds later to say the link had sent
// nothing. The player now exposes that state read-only as data-linkwait5560, and the card follows
// it. Round 5756.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const LW='This link has not sent any media yet. The host may be slow or blocking it. Check the address, then retry this source.';
await c.route('**/__slow5756.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5756.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5756.mp4');
await c.route('**/__slow5756.mp4',async r=>{await new Promise(z=>setTimeout(z,30000));return r.fulfill({status:200,contentType:'video/mp4',body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(2000);
await p.evaluate(()=>document.getElementById('recoveryCancel346').click());
await p.waitForTimeout(400);
assert.equal(await card(),await line(),'right after the cancel the card says what the player says');
assert.ok(/retry cancelled/i.test(await card()),'and that is the cancel notice');
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.linkwait5560==='no-media',null,{timeout:25000});
await p.waitForTimeout(500);
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').dataset.linkwait5560),'no-media','the player says the link has sent nothing');
assert.equal(await card(),await line(),'the card follows the player, got card: '+await card()+' line: '+await line());
assert.equal(await card(),await p.evaluate(k=>T(k),LW),'and that is the link-wait line, not the cancel notice');
assert.deepEqual(errors,[]);
console.log('PASS the card follows the link-wait state through the attribute');
});
