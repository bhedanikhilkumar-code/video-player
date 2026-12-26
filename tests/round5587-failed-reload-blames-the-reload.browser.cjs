const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5587-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// A retry that fails told the user to check the address, which was the one thing that was fine:
// the source had played from that address a moment earlier. The card below already said the
// reload failed, so the two surfaces disagreed. Round 5587.
let fail=false;
await c.route('**/__reload5587.mp4',r=>{if(fail)return r.fulfill({status:500,body:''});return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const card=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const RELOADED='Source reloaded. Press Play when ready.';
const FAILED='The reload failed. This source is still not playable.';
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__reload5587.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>document.getElementById('lpVideo').currentTime>1.2);
await p.evaluate(()=>document.getElementById('lpVideo').pause());
fail=true;
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reload failed/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:20000});
await p.waitForTimeout(400);
assert.equal(await msg(),await T(FAILED),'a failed reload says the reload failed on the player line too ('+JSON.stringify(await msg())+')');
assert.ok((await msg()).indexOf('address')<0,'it no longer tells the user to check the address that just worked');
assert.equal(await card(),await T(FAILED),'and the card says the same thing');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(FAILED),'the line follows the language switch');
assert.notEqual(await msg(),FAILED,'and is no longer English');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
// the next retry works and the plain reloaded line comes back
fail=false;
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>/reloaded/.test(document.getElementById('recoveryMsg346').textContent),null,{timeout:20000});
assert.equal(await msg(),await T(RELOADED),'a retry that works still says the source reloaded');
assert.equal(await card(),await T(RELOADED),'on both surfaces');
// a later drop of the same link is still called a stop, not a failed reload
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForTimeout(600);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.pause();v.currentTime=1.2;v.dispatchEvent(new Event('error'));});
await p.waitForTimeout(400);
assert.ok((await msg()).indexOf('reload failed')<0,'the reload wording does not stick to the next failure ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a reload that fails says so on both surfaces instead of blaming the address');
});
