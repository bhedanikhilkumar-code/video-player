const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5753-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.












// A retry is abandoned because the source changed, and the new source fails too. The card kept
// saying "Retry stopped because the source changed." while the player line said the reload failed
// - both wrong for a source nobody retried. Round 5753.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
await c.route('**/__slow5753.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5753.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5753.mp4');
await c.route('**/__slow5753.mp4',async r=>{await new Promise(z=>setTimeout(z,20000));return r.fulfill({status:200,contentType:'video/mp4',body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(1000);
fs.writeFileSync('/tmp/broken5753.mp4',Buffer.from([0,0,0,0x18,0x66,0x74,0x79,0x70,0x6d,0x70,0x34,0x32,0,0,0,0,1,2,3,4,5,6,7,8]));
await p.setInputFiles('#lpFile','/tmp/broken5753.mp4');
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(700);
assert.ok(!/source changed/i.test(await card()),'the card stops describing the abandoned retry, got: '+await card());
assert.ok(!/reload failed/i.test(await line()),'the new source was never retried, so it is not a failed reload, got: '+await line());
assert.ok(/could not be played/i.test(await line()),'the line explains the new failure, got: '+await line());
assert.ok(/not supported|could not be decoded/i.test(await card()),'and the card agrees, card: '+await card()+' line: '+await line());
assert.deepEqual(errors,[]);
console.log('PASS a new source that fails is explained on both surfaces, not as an abandoned retry');
});
