const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8638: the same precondition 8637 closed for links, one layer over. The link queue refuses a duplicate
// address; the file batch did not, so picking the same file twice gave two rows with the same name - and because
// the failure mark is kept per File object (8627), only one of them carried it. Two rows a person cannot tell
// apart, one saying the file failed and one not, both bound to fail the same way.
// Driven: the same file twice in one batch, then two copies of one clip that differ by name, then the failing row
// played. The duplicate is refused by the key the app already uses for a file's identity - name|size|lastModified -
// so a copy under another name stays its own row, with its own mark.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8638-'));
const good=path.join(dir,'good.mp4'), copy=path.join(dir,'copy-of-good.mp4'), bad=path.join(dir,'broken.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
fs.copyFileSync(good,copy);
fs.writeFileSync(bad,Buffer.from('this is not a video at all'));
const rows=()=>p.evaluate(()=>({n:document.querySelectorAll('#lpQueue li').length,
  names:[...document.querySelectorAll('#lpQueue li')].map(li=>((li.querySelector('.file-name')||{}).textContent||'')),
  marks:[...document.querySelectorAll('#lpQueue li')].map(li=>!!li.querySelector('.file-fail')),
  label:(document.getElementById('lpPickLabel')||{}).textContent||''}));
await p.setInputFiles('#lpFile',[bad,bad]);
await p.waitForTimeout(900);
const same=await rows();
assert.equal(same.n,1,'the same file twice in one batch is one row ('+same.n+': '+same.names.join(', ')+')');
assert.equal(same.marks.filter(Boolean).length,1,'and the one row that remains is the one that failed, marked');
await p.setInputFiles('#lpFile',[good,copy]);
await p.waitForTimeout(900);
const copies=await rows();
assert.equal(copies.n,2,'two copies under different names are two rows ('+copies.n+': '+copies.names.join(', ')+')');
assert.equal(new Set(copies.names).size,2,'each with its own name, so a person can tell them apart');
assert.equal(copies.marks.filter(Boolean).length,0,'and neither carries a failure mark');
console.log('round 8638 ok, console errors:',errors.length);
});
