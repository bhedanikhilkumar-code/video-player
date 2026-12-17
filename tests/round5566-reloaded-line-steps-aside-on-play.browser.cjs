const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// "Source reloaded. Press Play when ready." stayed in the status line after the user pressed
// Play and the video was playing. It is an instruction for a moment that has passed.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-play5566-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
let hits=0;
await c.route('**/__play5566.mp4',r=>{hits++;return hits===1?r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part}):(()=>{const h=r.request().headers().range,m=h&&/bytes=(\d+)-(\d*)/.exec(h);if(!m)return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});const st=+m[1],en=m[2]?+m[2]:full.length-1;return r.fulfill({status:206,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+st+'-'+en+'/'+full.length},body:full.slice(st,en+1)});})();});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const OK='Source reloaded. Press Play when ready.';
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__play5566.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.currentTime>1;},null,{timeout:15000});
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(k=>document.getElementById('lpSessionMsg').textContent.indexOf(k)>=0,OK,{timeout:15000});
assert.equal(await msg(),OK,'the reloaded line is up after the retry');
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>!document.getElementById('lpVideo').paused,null,{timeout:10000});
await p.waitForTimeout(600);
const after=await msg();
assert.ok(after.indexOf('Press Play')<0,'the reloaded line steps aside once playback starts ('+JSON.stringify(after)+')');
assert.equal(after,await p.evaluate(()=>T('Playing this link.')),'the line says the link is playing instead of asking for a Play that already happened ('+JSON.stringify(after)+')');
assert.deepEqual(errors,[]);
console.log('PASS the reloaded line steps aside when playback starts: '+JSON.stringify(after.slice(0,60)));
});
