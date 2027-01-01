const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8642: the door round 274 built for "Open with" accepts anything, including a file the app can already
// tell is not media - so a text file or a photo becomes a queue row that exists only to fail, and the person has
// to remove it. The drop zone has refused exactly those files since 5577, and it refuses them by the one rule
// that also keeps its promise to 274: a file the browser labels video or audio is accepted, a file with no type
// and no media extension is accepted (a recording the system hands over unlabelled), and only a file that is
// positively something else is turned away. That rule now lives in one place and both doors use it.
// Driven, through window.vpOpenFiles:
//   1. a text file and an image are refused, with the same sentence the drop zone uses, and leave no row;
//   2. a video the picker does not list (.mkv) is still accepted, which is what 274 was built for;
//   3. a file with no type and no extension is still accepted;
//   4. a mixed list keeps the playable file, refuses the other, and says one was left out - the same count
//      sentence the drop zone says (5578);
//   5. the drop zone still refuses the same file, so the two doors agree.
const openWith=list=>p.evaluate(list=>{
  const files=list.map(([name,type])=>new File(['hello there'],name,type?{type}:{}));
  const ok=window.vpOpenFiles(files);
  return {ok,rows:[...document.querySelectorAll('#lpQueue li')].map(li=>(li.querySelector('.file-name')||{}).textContent||''),
    toast:(document.getElementById('vpToast')||{}).textContent||''};
},list);
const drop=(name,type)=>p.evaluate(({name,type})=>{
  const dt=new DataTransfer();dt.items.add(new File(['hello there'],name,type?{type}:{}));
  window.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true}));
  return {rows:[...document.querySelectorAll('#lpQueue li')].map(li=>(li.querySelector('.file-name')||{}).textContent||''),
    toast:(document.getElementById('vpToast')||{}).textContent||''};
},{name,type});

// 1. What the app can identify as not media never becomes a row.
const text=await openWith([['notes.txt','text/plain']]);
assert.equal(text.ok,false,'a text file is refused at this door ('+text.ok+')');
assert.equal(text.rows.length,0,'and leaves no row to clean up ('+text.rows.join(', ')+')');
assert.match(text.toast,/cannot be played here/,'and says so in the drop zone\'s words ('+text.toast+')');
const image=await openWith([['photo.png','image/png']]);
assert.equal(image.ok,false,'a photo is refused too ('+image.ok+')');
assert.equal(image.rows.length,0,'and leaves no row ('+image.rows.join(', ')+')');

// 2. A video the picker does not list is still accepted - this is what 274 was built for.
const mkv=await openWith([['film.mkv','video/x-matroska']]);
assert.equal(mkv.ok,true,'a video the picker does not list is accepted ('+mkv.ok+')');
assert.deepEqual(mkv.rows,['film.mkv'],'and is the row ('+mkv.rows.join(', ')+')');

// 3. A recording handed over with no type and no extension is still accepted.
const bare=await openWith([['recording','']]);
assert.equal(bare.ok,true,'a file with no type and no extension is accepted ('+bare.ok+')');
assert.deepEqual(bare.rows,['recording'],'and is the row ('+bare.rows.join(', ')+')');

// 4. A mixed list keeps what can play and counts what it left out.
const mixed=await openWith([['notes.txt','text/plain'],['film.mkv','video/x-matroska']]);
assert.equal(mixed.ok,true,'a mixed list opens the file that can play ('+mixed.ok+')');
assert.deepEqual(mixed.rows,['film.mkv'],'and only that one ('+mixed.rows.join(', ')+')');
assert.match(mixed.toast,/Skipped files that cannot be played here: 1/,'saying one was left out ('+mixed.toast+')');

// 5. The drop zone still refuses the same file, so the two doors say the same thing.
const dropped=await drop('notes.txt','text/plain');
assert.match(dropped.toast,/cannot be played here/,'the drop zone still refuses it ('+dropped.toast+')');
assert.deepEqual(dropped.rows,['film.mkv'],'and the drop changes nothing that was already open ('+dropped.rows.join(', ')+')');
console.log('round 8642 ok, console errors:',errors.length);
});
