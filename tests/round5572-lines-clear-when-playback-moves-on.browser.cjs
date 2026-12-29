const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Two lines outlived the state they described: "Playing this link." stayed after the clip reached
// its end, and the recovery card kept "Source reloaded. Press Play when ready." while the clip
// was playing. Each is a state that had changed.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-move5572-')),f=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f),part=full.slice(0,Math.round(full.length*0.62));
let n=0;
await c.route('**/__move5572.mp4',r=>{n++;return n===1?r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part}):r.fulfill({status:200,contentType:'video/mp4',body:full});});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const panel=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__move5572.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.currentTime>1;},null,{timeout:15000});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(()=>document.getElementById('recoveryMsg346').textContent.indexOf('Source reloaded')>=0,null,{timeout:15000});
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>!document.getElementById('lpVideo').paused,null,{timeout:10000});
await p.waitForTimeout(500);
assert.equal(await msg(),await T('Playing this link.'),'the line says the link is playing while it plays');
assert.ok((await panel()).indexOf('Press Play when ready')<0,'the card stops asking for a Play once playback started ('+JSON.stringify(await panel())+')');
await p.waitForFunction(()=>document.getElementById('lpVideo').ended,null,{timeout:20000});
await p.waitForTimeout(600);
const ended=await msg();
assert.equal(ended,await T('Finished playing this link.'),'the line says the link finished instead of claiming it is playing ('+JSON.stringify(ended)+')');
assert.deepEqual(errors,[]);
console.log('PASS the playing and reloaded lines step aside when playback moves on: '+JSON.stringify(ended));
});
