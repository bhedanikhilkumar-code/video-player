const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A transfer that ends before the file does is not a format problem and not a bad address. The
// video plays for a few seconds and then stops. The player used to answer that with "This link
// could not be played" and the recovery panel with "could not be decoded", both of which send
// the user to the format when the problem is that the data stopped arriving.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-part5588-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
const LINKSTOP='This link stopped partway. The transfer ended before the file did, so check the connection and retry this source.';
const PANELSTOP='This source stopped partway. The transfer ended before the file did. Check the connection, then retry this source.';
// Served with the real length in Content-Length and fewer bytes on the wire: the connection ends
// early, which is what a dropped transfer looks like to the element.

// A queued link that fails was answered on the player's line with "Check the address or try
// another link" - an address the user never typed, and advice the queue box below already
// gives. A queued link now gets the queue's own words, and the line goes when the queue opens
// the next link. Round 5588.
const QUEUEADVICE='This media link could not play. Choose another link or use Media queue recovery.';
await c.route('**/__bad5588.mp4',r=>r.fulfill({status:500,body:''}));
await c.route('**/__good5588.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__bad5588.mp4',name:'bad clip'},{url:o+'/__good5588.mp4',name:'good clip'}]),org);
await p.waitForTimeout(200);
await p.evaluate(()=>{document.getElementById('mediaQueueAuto347').checked=true;document.getElementById('mediaQueueAuto347').dispatchEvent(new Event('change'));});
await p.evaluate(()=>{document.getElementById('mediaQueueSkip349').checked=true;document.getElementById('mediaQueueSkip349').dispatchEvent(new Event('change'));});
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button')[0].click());
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error;},null,{timeout:15000});
await p.waitForTimeout(300);
assert.equal(await msg(),await T(QUEUEADVICE),'a queued link that fails gets the queue advice ('+JSON.stringify(await msg())+')');
assert.ok((await msg()).indexOf('address')<0,'not advice to check an address the user never typed');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(QUEUEADVICE),'the line follows the language switch');
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='gu'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.locator('#langBtn').click();await p.waitForFunction(()=>document.documentElement.lang==='en'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.readyState>=2&&!/bad5588/.test(v.currentSrc||v.src);},null,{timeout:25000});
await p.waitForTimeout(600);
assert.ok((await msg()).indexOf('could not play')<0,'the failure line is gone once the next queued link opens ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a queued link that fails gives the queue advice and drops the line when the next link opens');
});
