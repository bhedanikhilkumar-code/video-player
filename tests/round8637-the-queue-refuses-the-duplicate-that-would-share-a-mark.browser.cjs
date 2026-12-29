const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8637: the collision my own two changes could have made - 8620 keys the remembered position by address
// and 8627 keys the row mark by address, so two rows sharing one url would share one mark and one position. The
// question was whether a mark on two rows would be the truth or a lie.
// Driven, and the state is not reachable: the queue refuses the duplicate. Adding the same url twice gives one
// row, adding it again after it has failed still gives one row, and adding saved links whose shelf holds the same
// url twice gives one row per distinct address. So there is never a second row to disagree with the first, and
// the mark's claim stays true in the form it exists in: one row per address, one mark per address.
// What this pins is the refusal itself, because it is what makes the mark-by-url decision safe: if a future
// change lets the queue hold the same address twice, this goes red and the next lane has to decide what a mark
// on two rows means rather than inheriting an answer that only worked while duplicates were impossible.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8637-'));
const f=path.join(dir,'long.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=160x90:rate=15','-t','8','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const clip=fs.readFileSync(f);
await c.route('**/x.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:clip.subarray(0,Math.floor(clip.length*0.55))}));
await c.route('**/good.mp4',r=>r.fulfill({status:200,headers:{'content-type':'video/mp4','accept-ranges':'none','cache-control':'no-store'},body:clip}));
const rows=()=>p.evaluate(()=>({n:document.querySelectorAll('#mediaLinkQueueRows347 li').length,
  urls:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>li.dataset.mediaUrl||''),
  marks:[...document.querySelectorAll('#mediaLinkQueueRows347 li')].map(li=>!!li.querySelector('.file-fail')),
  qmsg:(document.getElementById('mediaQueueMsg347')||{}).textContent||''}));
await p.evaluate(()=>{document.getElementById('mediaLinkQueue347').open=true;});
const add=async u=>{await p.fill('#lpLinkIn303',u);await p.evaluate(()=>document.getElementById('mediaQueueAdd347').click());await p.waitForTimeout(350);};
await add('https://q.test/x.mp4');
await add('https://q.test/x.mp4');
const twice=await rows();
assert.equal(twice.n,1,'the same url added twice is one row ('+twice.n+')');
assert.match(twice.qmsg,/Skipped duplicates/,'and the queue says it skipped the duplicate ('+twice.qmsg+')');
await add('https://q.test/good.mp4');
assert.equal((await rows()).n,2,'a different url is a second row');
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 button[data-media-action="play"]')[0].click());
await p.waitForTimeout(800);
await p.evaluate(()=>{const v=document.getElementById('lpVideo');v.muted=true;v.play().catch(()=>{});});
await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});
await p.waitForTimeout(800);
const failed=await rows();
assert.equal(failed.n,2,'the failed link did not become a second row ('+failed.n+')');
assert.equal(failed.marks[0],true,'the row for that address is marked');
assert.equal(failed.marks[1],false,'and the other address is not');
await add('https://q.test/x.mp4');
const again=await rows();
assert.equal(again.n,2,'re-adding the failed url still gives no duplicate ('+again.n+')');
assert.equal(again.marks[0],true,'and the existing row keeps its mark');
await p.evaluate(()=>{localStorage.setItem('vp-media-shelf346.v1',JSON.stringify([
  {name:'A',url:'https://q.test/x.mp4'},{name:'B',url:'https://q.test/x.mp4'}]));});
await p.evaluate(()=>document.getElementById('mediaQueueSaved347').click());
await p.waitForTimeout(600);
const shelf=await rows();
assert.equal(shelf.n,2,'a shelf holding the same url twice adds nothing new ('+shelf.n+')');
assert.equal(new Set(shelf.urls).size,shelf.urls.length,'and no address appears twice in the queue ('+shelf.urls.join(', ')+')');
console.log('round 8637 ok, console errors:',errors.length);
});
