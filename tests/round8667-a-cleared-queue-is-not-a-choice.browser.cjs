const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8667: clearing the queue under a failure. The queue box says "Media queue cleared. Queue playback stopped." and
// the rows are gone, but the player's line and the card went on saying "Choose another link" - advice to choose from a
// queue that no longer holds anything, decided when the link failed and never re-worked when the queue emptied. Same
// class as 8666, from the other direction: 8666 was a sentence that read a proxy for the fact, this is a sentence that
// was decided once and not revisited when the fact changed.
// The sentence now follows the queue: with nothing left to choose the line takes the no-choice wording, which is the
// same wording a one-row queue gets.
// Driven: a failed link in a two-row queue, then Clear; then a failed link in a one-row queue, then Clear, so the two
// states cannot be confused; the queue box is asserted at each step as the control.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8667-'));
const f=path.join(dir,'g.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t','8','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok8667.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await c.route('**/__dead8667.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'no'}));
const origin=await p.evaluate(()=>location.origin);
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),queue:t('mediaQueueMsg347'),
    rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length};});
const seed=async l=>{await p.evaluate(o=>window.__vpMediaQueue349.replace(o.list),{list:l.map(n=>({url:origin+'/__'+n+'.mp4',name:n}))});await p.waitForTimeout(300);};
const playRow=async i=>{await p.evaluate(n=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[n].click(),i);
  await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});await p.waitForTimeout(700);};

await seed(['dead8667','ok8667']);
await playRow(0);
let s=await st();
assert.equal(s.rows,2,'two rows before the clear ('+s.rows+')');
assert.match(s.session,/Choose another link/,'while rows are left the line offers one ('+s.session+')');
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(900);
s=await st();
assert.equal(s.rows,0,'the queue is empty ('+s.rows+')');
assert.match(s.queue,/cleared/,'and the queue box says so ('+s.queue+')');
assert.match(s.session,/Add another link/,'the line now says to add one, because there is nothing to choose ('+s.session+')');
assert.doesNotMatch(s.session,/Choose another link/,'and no longer offers a choice that is gone ('+s.session+')');
assert.match(s.card,/Add another link/,'the card agrees ('+s.card+')');
assert.doesNotMatch(s.card,/Choose another link/,'on both surfaces ('+s.card+')');
// One row: the same wording before and after the clear, because there was never a choice.
await seed([]);await seed(['dead8667']);
await playRow(0);
s=await st();
assert.match(s.session,/Add another link/,'one row: add, before the clear ('+s.session+')');
await p.evaluate(()=>document.getElementById('mediaQueueClear347').click());
await p.waitForTimeout(900);
s=await st();
assert.match(s.session,/Add another link/,'one row: still add after the clear ('+s.session+')');
assert.match(s.card,/Add another link/,'the card too ('+s.card+')');
console.log('round 8667 ok, console errors:',errors.length);
});
