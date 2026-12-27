const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5767: the element fires "play" the moment play() is called, so a queued link whose host
// had not sent anything yet was announced as "Playing this link." for as long as the wait lasted.
// The queue also wrote that line itself before calling play(). A link that is starting now says
// it is opening, and only real playback says it is playing.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-open5767-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__slow5767.mp4',async r=>{ await new Promise(x=>setTimeout(x,6000)); await r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}); });
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const org=await p.evaluate(()=>location.origin);
await p.evaluate(o=>window.__vpMediaQueue349.replace([{url:o+'/__slow5767.mp4',name:'slow clip'}]),org);
await p.waitForTimeout(200);
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button')[0].click());
await p.waitForTimeout(2000);
const rs=await p.evaluate(()=>document.getElementById('lpVideo').readyState);
const line=await msg();
assert.ok(rs<2,'the source has not arrived yet, so nothing is playing (readyState '+rs+')');
assert.equal(line,await T('Opening the link…'),'a link still opening says so ('+JSON.stringify(line)+')');
assert.notEqual(line,await T('Playing this link.'),'it is not called playing before any media arrived');
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;return v.play().catch(()=>{});});
await p.waitForFunction(()=>!document.getElementById('lpVideo').paused,null,{timeout:15000});
await p.waitForTimeout(600);
assert.equal(await msg(),await T('Playing this link.'),'and once it plays it says playing ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a queued link that is still opening is not called playing');
});
