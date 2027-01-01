const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8666: stopping the queue after a link failed. The queue box says "Queue playback stopped. The links are kept."
// - and they are, in the list, one click each - while the player's line and the card went on saying "Add another link",
// because the choice question 8659 asked was "is a neighbour BUTTON enabled", and stopping the queue disables both
// buttons by leaving no row current. Advice to add a link, over a queue that is holding links, is the same defect 8659
// fixed, reached through a different control. The question is now "does the queue hold a row other than this one",
// with the buttons kept as the fallback for the moment before the rows are painted.
// Driven: a failed link in a two-row queue, Stop, then the same in a one-row queue, asserting the player's line, the
// card and the queue box at each step, so the two states cannot be confused.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8666-'));
const f=path.join(dir,'g.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t','8','-f','lavfi','-i','sine=frequency=440','-t','8','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok8666.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await c.route('**/__dead8666.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'no'}));
const origin=await p.evaluate(()=>location.origin);
const st=()=>p.evaluate(()=>{const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),card:t('recoveryMsg346'),queue:t('mediaQueueMsg347'),
    rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length,
    prevDisabled:document.getElementById('mediaQueuePrev347').disabled,
    nextDisabled:document.getElementById('mediaQueueNext347').disabled,
    err:v.error?v.error.code:null};});
const seed=async l=>{await p.evaluate(o=>window.__vpMediaQueue349.replace(o.list),{list:l.map(n=>({url:origin+'/__'+n+'.mp4',name:n}))});await p.waitForTimeout(300);};
const playRow=async i=>{await p.evaluate(n=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[n].click(),i);
  await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});await p.waitForTimeout(700);};

// Two rows: fail one, then stop the queue. The rows stay, so the advice must stay "choose".
await seed(['dead8666','ok8666']);
await playRow(0);
let s=await st();
assert.equal(s.rows,2,'two rows in the queue ('+s.rows+')');
assert.match(s.session,/Choose another link/,'before stopping, the line offers the other row ('+s.session+')');
await p.evaluate(()=>document.getElementById('mediaQueueStop347').click());
await p.waitForTimeout(800);
s=await st();
assert.equal(s.rows,2,'the links are kept after Stop ('+s.rows+')');
assert.match(s.queue,/Queue playback stopped/,'and the queue box says so ('+s.queue+')');
assert.equal(s.prevDisabled&&s.nextDisabled,true,'both neighbour buttons are greyed out, which is what misled 8659 ('+s.prevDisabled+'/'+s.nextDisabled+')');
assert.match(s.session,/Choose another link/,'the line still offers the rows that are kept ('+s.session+')');
assert.doesNotMatch(s.session,/Add another link/,'and does not tell the person to add one ('+s.session+')');
assert.match(s.card,/Choose another link/,'the card agrees ('+s.card+')');
assert.doesNotMatch(s.card,/Add another link/,'and neither surface asks for a new link ('+s.card+')');
// The rows really are still usable: clicking one plays it.
await p.evaluate(()=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[1].click());
await p.waitForTimeout(1800);
s=await st();
assert.equal(s.err,null,'the kept row plays after the stop ('+s.err+')');

// One row: nothing else to choose, so "add" is the honest advice even after a stop.
await seed([]);await seed(['dead8666']);
await playRow(0);
s=await st();
assert.equal(s.rows,1,'one row in the queue ('+s.rows+')');
assert.match(s.session,/Add another link/,'with nothing else queued the line says to add one ('+s.session+')');
await p.evaluate(()=>document.getElementById('mediaQueueStop347').click());
await p.waitForTimeout(800);
s=await st();
assert.match(s.session,/Add another link/,'and it still does after a stop ('+s.session+')');
assert.match(s.card,/Add another link/,'the card too ('+s.card+')');
console.log('round 8666 ok, console errors:',errors.length);
});
