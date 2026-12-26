const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8639: the third door into the local queue is the drop zone, and it has its own filter and its own
// sentence - "Skipped files that cannot be played here: {n}" (5578). 8638 made the batch refuse a duplicate at
// the picker and at vpOpenFiles; the drop zone goes through the same function, so the question is whether the
// rows stay tellable apart and whether that count stays true when a duplicate is in the drop.
// Driven: the same playable file dropped twice; then a drop mixing one playable file with one that is not media;
// then a drop carrying the duplicate and the non-media file together, which is where a count could double-count.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8639-'));
const bad=path.join(dir,'broken.mp4');
fs.writeFileSync(bad,Buffer.from('this is not a video at all'));
const rows=()=>p.evaluate(()=>({n:document.querySelectorAll('#lpQueue li').length,
  names:[...document.querySelectorAll('#lpQueue li')].map(li=>((li.querySelector('.file-name')||{}).textContent||'')),
  toast:(document.getElementById('vpToast')||{}).textContent||''}));
const drop=names=>p.evaluate(list=>{
  const dt=new DataTransfer();
  list.forEach(n=>{
    const body=n.endsWith('.mp4')?'this is not a video at all':'just some notes';
    dt.items.add(new File([body],n,{type:n.endsWith('.mp4')?'video/mp4':'text/plain',lastModified:1700000000000}));
  });
  window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
},names);
await drop(['broken.mp4','broken.mp4']);
await p.waitForTimeout(900);
const twice=await rows();
assert.equal(twice.n,1,'the same file dropped twice is one row ('+twice.n+': '+twice.names.join(', ')+')');
await drop(['broken.mp4','notes.txt']);
await p.waitForTimeout(900);
const mixed=await rows();
assert.equal(mixed.n,1,'the mixed drop keeps the playable file only ('+mixed.n+')');
assert.match(mixed.toast,/Skipped files that cannot be played here: 1/,'and says one was left out ('+mixed.toast+')');
await drop(['broken.mp4','broken.mp4','notes.txt']);
await p.waitForTimeout(900);
const both=await rows();
assert.equal(both.n,1,'the duplicate plus a non-media file still leaves one row ('+both.n+')');
assert.match(both.toast,/Skipped files that cannot be played here: 1/,'and the count counts the non-media file once, not the duplicate ('+both.toast+')');
assert.equal(new Set(both.names).size,both.n,'no two rows share a name ('+both.names.join(', ')+')');
console.log('round 8639 ok, console errors:',errors.length);
});
