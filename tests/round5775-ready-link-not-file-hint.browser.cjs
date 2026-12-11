const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5775: a direct link that loaded but has not started playing left the status line on the
// local-file hint - "Select one or more local files..." while a link sat ready in the player. The
// card beside it said "Ready to play". Round 7571 fixed the same hint while a link plays; this is
// the paused half.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-ready5775-'));
const f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=4','-f','lavfi','-i','sine=frequency=440:duration=4','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok5775.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const hint=await T('Select one or more local files. Notification and lock-screen controls are local-file only, so a link plays in the tab. Free, no account.');
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__ok5775.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.waitForTimeout(700);
const ready=await msg();
assert.notEqual(ready,hint,'a loaded link is not described with the local-file hint');
assert.equal(ready,await T('Ready to play'),'a loaded link that has not started says it is ready ('+JSON.stringify(ready)+')');
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;return v.play().catch(()=>{});});
await p.waitForTimeout(900);
assert.equal(await msg(),await T('Playing this link.'),'and it still says playing once it plays ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a loaded but paused link says it is ready, not the local-file hint');
});
