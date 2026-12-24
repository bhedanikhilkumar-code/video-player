const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5584-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// A reload can wait 15 seconds before the card gives up. The card said "Reloading this source..."
// for the whole wait, so a stuck reload looked like a hang. It now shows the seconds left, and
// the number goes away when the retry ends. Round 5584.
let hits=0;
await c.route('**/__slow5584.mp4',r=>{hits++;if(hits===1)return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});/* later requests never answer */});
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__slow5584.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/^Reloading this source/.test(document.getElementById('recoveryMsg346').textContent));
const first=await card();
const n1=/\((\d+) sec left\)/.exec(first);
assert.ok(n1&&+n1[1]>=13&&+n1[1]<=15,'the card shows the seconds left ('+JSON.stringify(first)+')');
await p.waitForTimeout(3200);
const later=await card(), n2=/\((\d+) sec left\)/.exec(later);
assert.ok(n2&&+n2[1]<=+n1[1]-2,'and it counts down ('+JSON.stringify(later)+')');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
const hi=await card();
assert.ok(/सेकंड बचे/.test(hi),'the unit follows the language switch ('+JSON.stringify(hi)+')');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.evaluate(()=>document.getElementById('recoveryCancel346').click());
const done=await card();
assert.ok(done.indexOf('sec left')<0&&done.indexOf('(')<0,'the count is gone once the retry is cancelled ('+JSON.stringify(done)+')');
await p.waitForTimeout(2200);
assert.ok((await card()).indexOf('sec left')<0,'and does not come back');
assert.deepEqual(errors,[]);
console.log('PASS a reload that is taking a while shows the seconds left and drops the count when it ends');
});
