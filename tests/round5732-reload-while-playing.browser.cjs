const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5732-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.





// The user can press Play while the reload is still waiting. Playback then starts before the
// "Source reloaded" line is written and no play event follows it, so both surfaces told the user
// to press Play while the video was already playing. Round 5732.
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const line=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
await c.route('**/__slow5732.mp4',r=>r.fulfill({status:500,body:''}));
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5732.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
await p.unroute('**/__slow5732.mp4');
await c.route('**/__slow5732.mp4',async r=>{await new Promise(z=>setTimeout(z,5000));return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForTimeout(800);
await p.evaluate(()=>document.getElementById('lpPlayPauseBtn').click());
await p.waitForTimeout(6000);
const playing=await p.evaluate(()=>{const v=document.getElementById('lpVideo');return {t:+v.currentTime.toFixed(2),paused:v.paused,err:v.error&&v.error.code};});
assert.ok(playing.t>0.5&&!playing.paused,'the video really is playing through the reload ('+JSON.stringify(playing)+')');
assert.ok(!/press play when ready/i.test(await card()),'the card does not ask for Play while it plays, got: '+await card());
assert.ok(!/press play when ready/i.test(await line()),'the player line does not ask for Play while it plays, got: '+await line());
assert.equal(await card(),await p.evaluate(k=>T(k),'Source reloaded. Playing this source.'),'both say it is playing');
assert.equal(await line(),await p.evaluate(k=>T(k),'Source reloaded. Playing this source.'),'and agree');
assert.deepEqual(errors,[]);
console.log('PASS a reload that completes while playing does not ask for Play');
});
