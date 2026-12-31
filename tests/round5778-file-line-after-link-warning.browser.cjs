const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 5778: picking a file while a link's "has not sent any media yet" warning was up left the
// status line on the generic "Select one or more local files" hint, even while the file played.
// The warning had replaced the file's own line, and clearing the warning restored the default
// instead of the file. The file line names the file and its place in the batch.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-fileline5778-'));
const mk=(n,d)=>{const f=path.join(dir,n);cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i',`testsrc2=size=320x180:rate=15:duration=${d}`,'-f','lavfi','-i',`sine=frequency=440:duration=${d}`,'-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);return f;};
const one=mk('alpha.mp4',4), two=mk('bravo.mp4',4);
await c.route('**/__stall5778.mp4',r=>{});
const msg=()=>p.locator('#lpSessionMsg').evaluate(e=>e.textContent.trim());
await p.setInputFiles('#lpFile',one);
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2,null,{timeout:20000});
await p.waitForTimeout(500);
const fileLine=await msg();
assert.ok(/alpha\.mp4/.test(fileLine),'the first file is named on the line ('+JSON.stringify(fileLine)+')');
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;return v.play().catch(()=>{});});
await p.waitForTimeout(800);
await p.evaluate(()=>{document.getElementById('lpLinkIn303').value=location.origin+'/__stall5778.mp4';document.getElementById('lpLinkGo303').click();});
await p.waitForFunction(()=>document.getElementById('lpVideo').dataset.linkwait5560==='no-media',null,{timeout:20000});
await p.waitForTimeout(300);
await p.setInputFiles('#lpFile',two);
await p.waitForFunction(()=>document.getElementById('lpVideo').readyState>=2&&/blob:/.test(document.getElementById('lpVideo').currentSrc||''),null,{timeout:20000});
await p.waitForTimeout(700);
const after=await msg();
assert.ok(/bravo\.mp4/.test(after),'the file picked after the link warning is named again ('+JSON.stringify(after)+')');
assert.ok(after.indexOf('Select one or more local files')<0,'the generic hint is gone while that file is the source');
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;return v.play().catch(()=>{});});
await p.waitForTimeout(900);
assert.ok(/bravo\.mp4/.test(await msg()),'and it is still named while it plays ('+JSON.stringify(await msg())+')');
assert.deepEqual(errors,[]);
console.log('PASS a file picked after a link warning is named on the line');
});
