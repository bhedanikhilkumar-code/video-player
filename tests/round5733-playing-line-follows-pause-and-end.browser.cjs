const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5733-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.






// Round 5732 says "Source reloaded. Playing this source." when the reload finishes mid-playback.
// That line then stayed while the video was paused and after it reached its end. Round 5733.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const PLAYING='Source reloaded. Playing this source.';
await c.route('**/__slow5733.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5733.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5733.mp4');
await c.route('**/__slow5733.mp4',async r=>{await new Promise(z=>setTimeout(z,4000));return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(700);
await p.evaluate(()=>document.getElementById('lpPlayPauseBtn').click());
await p.waitForTimeout(5000);
assert.equal(await card(),await p.evaluate(k=>T(k),PLAYING),'the playing line is up first');
await p.evaluate(()=>document.getElementById('lpPlayPauseBtn').click());
await p.waitForTimeout(900);
assert.equal(await p.evaluate(()=>document.getElementById('lpVideo').paused),true,'the video really is paused');
assert.notEqual(await card(),await p.evaluate(k=>T(k),PLAYING),'the card stops saying it is playing, got: '+await card());
assert.equal(await card(),await p.evaluate(k=>T(k),'Source reloaded. Press Play when ready.'),'it says the source is ready to play');
assert.equal(await line(),await card(),'and the player line agrees');
await p.evaluate(()=>document.getElementById('lpPlayPauseBtn').click());
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:25000});
await p.waitForTimeout(800);
assert.equal(await card(),await p.evaluate(k=>T(k),'Finished playing this link.'),'the card says the link finished, got: '+await card());
assert.equal(await line(),await card(),'and the player line agrees');
assert.deepEqual(errors,[]);
console.log('PASS the playing line follows pause and end');
});
