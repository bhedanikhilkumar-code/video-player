const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8643: a copy the app wrote is never refused by the rule the app applies. The offline shelf stores a file
// when the browser labels it audio or video OR when its name ends in a media extension (432's save), so a file
// that reached the queue named .mp4 with a non-media label can sit in the shelf with that label in its metadata.
// 8642's rule then reads the stored label first and refuses it - the app turning away a copy it wrote itself, and
// the person told to "save the original file again" for a file that is already saved. The shelf recovers the type
// from the copy's own extension instead, which is a fact about the file rather than a guess about the label.
// Driven through the shelf: save a copy named .mp4 whose label is text/plain, then open it from the shelf.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8643-'));
const clip=path.join(dir,'renamed.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','5','-f','lavfi','-i','sine=frequency=440','-t','5','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',clip]);
await p.locator('#offlineShelf432 > summary').click();
// The label is the lie: a real mp4 handed over as text/plain, the way a file that came from the picker can be.
await p.locator('#offlineFiles432').setInputFiles([{name:'renamed.mp4',mimeType:'text/plain',buffer:fs.readFileSync(clip)}]);
await p.waitForFunction(()=>document.querySelectorAll('#offlineRows432 article').length===1,null,{timeout:15000});
const stored=await p.evaluate(async()=>{const d=await new Promise((res,rej)=>{const r=indexedDB.open('vp-offline-media432.v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});return await new Promise((res,rej)=>{const tx=d.transaction('meta','readonly'),r=tx.objectStore('meta').getAll();tx.oncomplete=()=>{d.close();res(r.result.map(x=>({name:x.name,type:x.type})));};tx.onerror=()=>rej(tx.error);});});
assert.equal(stored.length,1,'the shelf saved the copy ('+JSON.stringify(stored)+')');
assert.equal(stored[0].type,'text/plain','and kept the label it was handed, which is the label the rule reads ('+stored[0].type+')');
await p.locator('.offline-open432').click();
await p.waitForTimeout(1500);
const after=await p.evaluate(()=>({status:(document.getElementById('offlineStatus432')||{}).textContent||'',
  rows:[...document.querySelectorAll('#lpQueue li')].map(li=>(li.querySelector('.file-name')||{}).textContent||''),
  dur:(()=>{const v=document.getElementById('lpVideo');return v&&isFinite(v.duration)?Math.round(v.duration*10)/10:null;})()}));
assert.deepEqual(after.rows,['renamed.mp4'],'the copy the app saved opens, instead of being refused by the app\'s own rule ('+after.rows.join(', ')+' | '+after.status+')');
assert.doesNotMatch(after.status,/could not be opened/,'and the shelf does not tell the person to save a file it already has ('+after.status+')');
assert.ok(after.dur>4,'the copy really plays ('+after.dur+'s)');
console.log('round 8643 ok, console errors:',errors.length);
});
