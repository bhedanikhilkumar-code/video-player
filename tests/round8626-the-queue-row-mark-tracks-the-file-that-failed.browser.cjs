const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8626: the queue row's "Could not play" mark belongs to the file that failed, never to a row that did not.
// The states, with a broken file first in the queue and a good one behind it:
//   1. the broken file is the current row and carries the mark, while the good row carries none;
//   2. the good file is clicked: sampled at 120ms and again at a second, so a mark landing on the wrong row for
//      the length of a load would be caught - the good row never carries one, and the file-error line is gone;
//   3. the broken file is clicked again and the mark is still on that row alone.
// Round 8627 changed who owns the mark - it is kept per row now instead of only on the current row, which is why
// state 2 records the broken row keeping its mark rather than losing it, and why the link queue gained the same
// mark. What this test still protects is the part that did not change and must not: the mark never appears on a
// row that did not fail, in any of the three states.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8626-'));
const good=path.join(dir,'good.mp4'), bad=path.join(dir,'broken.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',good]);
fs.writeFileSync(bad,Buffer.from('this is not a video at all'));
const read=()=>p.evaluate(()=>({
  rows:[...document.querySelectorAll('#lpQueue li')].map(li=>({mark:!!li.querySelector('.file-fail'),
    name:(li.querySelector('.file-name')||{}).textContent||'',bad:li.querySelector('.file-fail')?(li.querySelector('.file-fail').textContent||''):''})),
  cur:(()=>{const a=document.querySelector('#lpQueue .chip.active');return a?a.textContent.replace(/\s+/g,' ').trim():'';})(),
  fileErr:(()=>{const e=document.getElementById('lpFileErr');return e&&!e.hidden?e.textContent:'';})(),
  card:document.getElementById('recoveryMsg346').textContent.trim()}));
const click=i=>p.evaluate(n=>{const b=document.querySelector('#lpQueue button[data-file-index="'+n+'"]');if(b)b.click();},i);
await p.setInputFiles('#lpFile',[bad,good]);
await p.waitForTimeout(900);
const first=await read();
assert.equal(first.rows.length,2,'both files are in the queue');
assert.equal(first.rows[0].mark,true,'the broken file\'s row carries the mark ('+first.rows[0].name+')');
assert.match(first.rows[0].bad,/Could not play/,'and the mark says what happened ('+first.rows[0].bad+')');
assert.equal(first.rows[1].mark,false,'the good file\'s row carries none');
assert.ok(first.fileErr.length>0,'the file-error line is up for the broken file');
await click(1);
await p.waitForTimeout(120);
const early=await read();
assert.equal(early.rows[0].mark,true,'the row that failed keeps its mark when another row loads (8627)');
assert.equal(early.rows[1].mark,false,'and none on the row that did not fail ('+early.rows[1].name+')');
await p.waitForTimeout(1200);
const settled=await read();
assert.equal(settled.rows[0].mark,true,'the broken row is still marked a second later');
assert.equal(settled.rows[1].mark,false,'the good file is still unmarked once it is playing');
assert.equal(settled.fileErr,'','and the file-error line is gone with it');
assert.match(settled.card,/Playing this source|Ready to play/,'the card agrees the good file is the one playing ('+settled.card+')');
await click(0);
await p.waitForTimeout(900);
const again=await read();
assert.equal(again.rows[0].mark,true,'the mark is still on the broken file when it is current again');
assert.equal(again.rows[1].mark,false,'and stays off the good row');
console.log('round 8626 ok, console errors:',errors.length);
});
