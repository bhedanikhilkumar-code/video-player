const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5650-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.



// The reload gives up after 15 seconds. A slow host can still deliver after that: the source then
// arrived and played while both surfaces went on saying it did not become ready, telling the user
// the reload failed when it had worked. Round 5650.
await c.route('**/__slow5650.mp4',r=>r.fulfill({status:500,body:''}));
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
// round 5701 split the give-up line: a direct link gets its own wording, so match the shape.
const GAVEUP=/did not become ready/i;
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5650.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5650.mp4');
await c.route('**/__slow5650.mp4',async r=>{await new Promise(z=>setTimeout(z,16000));return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/did not become ready/i.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:25000});
assert.ok(GAVEUP.test(await card()),'the give-up line is honest at 15s, got: '+await card());
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:15000});
await p.waitForTimeout(800);
assert.ok(!GAVEUP.test(await card()),'the card stops saying it never became ready once it did');
assert.ok(!GAVEUP.test(await line()),'and the player line stops saying it too');
assert.equal(await p.evaluate(()=>!!document.getElementById('lpVideo').error),false,'the source really did load');
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForTimeout(1200);
assert.ok(await p.evaluate(()=>document.getElementById('lpVideo').currentTime>0.3),'and it plays');
assert.deepEqual(errors,[]);
console.log('PASS a reload that gives up but then arrives takes the give-up line back');
});
