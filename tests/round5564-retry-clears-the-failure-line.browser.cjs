const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// A retry that worked used to leave the old failure line standing in the player's status line -
// "check the connection and retry this source" - while the recovery card right below it said
// the source had been reloaded. The retry had just succeeded, so the line was telling the user
// to do the thing they had already done.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-retry5564-'));
const fullPath=path.join(dir,'clip.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15:duration=8','-f','lavfi','-i','sine=frequency=440:duration=8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',fullPath]);
const full=fs.readFileSync(fullPath), part=full.slice(0,Math.round(full.length*0.62));
let hits=0;
// first request ends early, every later one is the whole file
await c.route('**/__retry5564.mp4',r=>{hits++;return hits===1?r.fulfill({status:200,contentType:'video/mp4',headers:{'Content-Length':String(full.length)},body:part}):(()=>{const h=r.request().headers().range,m=h&&/bytes=(\d+)-(\d*)/.exec(h);if(!m)return r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full});const st=+m[1],en=m[2]?+m[2]:full.length-1;return r.fulfill({status:206,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes','Content-Range':'bytes '+st+'-'+en+'/'+full.length},body:full.slice(st,en+1)});})();});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent);
const panel=()=>p.locator('#recoveryMsg346').evaluate(e=>e.textContent);
const T=k=>p.evaluate(k=>T(k),k);
const OK='Source reloaded. Press Play when ready.';
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__retry5564.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2);
await p.evaluate(()=>document.getElementById('lpVideo').play().catch(()=>{}));
await p.waitForFunction(()=>{const v=document.getElementById('lpVideo');return v.error&&v.currentTime>1;},null,{timeout:15000});
assert.ok(/stopped partway/.test(await msg()),'the failure line is up before the retry ('+JSON.stringify(await msg())+')');
await p.evaluate(()=>document.getElementById('recoveryRetry346').click());
await p.waitForFunction(k=>document.getElementById('recoveryMsg346').textContent.indexOf(k)>=0,OK,{timeout:15000});
assert.equal(await panel(),await T(OK),'the recovery card reports the reload');
assert.equal(await msg(),await T(OK),'the player status line stops telling the user to retry a retry that worked ('+JSON.stringify(await msg())+')');
assert.ok((await msg()).indexOf('stopped partway')<0,'the old stop line is gone');
await p.locator('#langBtn').click();
await p.waitForFunction(()=>document.documentElement.lang==='hi'&&document.querySelector('#langBtn').getAttribute('aria-busy')==='false', null,{timeout:30000});
assert.equal(await msg(),await T(OK),'the reloaded line follows the language switch');
assert.deepEqual(errors,[]);
console.log('PASS a working retry replaces the failure line, in EN and HI');
});
