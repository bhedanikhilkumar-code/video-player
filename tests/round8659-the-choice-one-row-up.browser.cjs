const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8659: the link that cannot play, one row up from a link that can. 5770 decided the sentence by the Next button
// alone, so a dead link on the LAST row was told to "Add another link" while a playable row sat directly above it,
// reachable by Prev and by clicking the row - and its own comment justified the split with "the last row has nothing
// to choose", which is false in that shape. The predicate is now "is there another row to choose", Prev included, and
// the three surfaces that decided it separately (the queue card, the queue status line, the player's line) share one
// implementation.
// Driven: the [good, dead] shape first - play the dead last row and read all three surfaces, then press Prev to show
// the row it was told to add is already there and plays - then the two shapes 5770 already handled, each on its own
// path, so widening the predicate cannot quietly break what it did before.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8659-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok8659.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await c.route('**/__dead8659.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'no'}));
const origin=await p.evaluate(()=>location.origin);
const ADD='Add another link', CHOOSE='Choose another link';
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  return {session:t('lpSessionMsg'),queue:t('mediaQueueMsg347'),card:t('recoveryMsg346'),cardPos:t('recoveryPosition346'),
    nextDisabled:document.getElementById('mediaQueueNext347').disabled,
    prevDisabled:document.getElementById('mediaQueuePrev347').disabled,
    rows:document.querySelectorAll('#mediaLinkQueueRows347 li').length,
    err:v?v.error?v.error.code:null:null,dur:v&&isFinite(v.duration)?Math.round(v.duration*10)/10:null};
});
const seed=async l=>{await p.evaluate(o=>window.__vpMediaQueue349.replace(o.list),{list:l.map(n=>({url:origin+'/__'+n+'.mp4',name:n}))});await p.waitForTimeout(300);};
const play=async i=>{await p.evaluate(n=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[n].click(),i);
  await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});await p.waitForTimeout(700);};
const says=(s,where)=>{for(const [label,text] of [['session line',s.session],['queue status',s.queue],['recovery card',s.card]]){
  assert.ok(text.includes(where),label+' says "'+where+'" ('+text+')');}};
const notSays=(s,where)=>{for(const [label,text] of [['session line',s.session],['queue status',s.queue],['recovery card',s.card]]){
  assert.ok(!text.includes(where),label+' does not say "'+where+'" ('+text+')');}};

// Shape 1: a good link, then a dead one, playing the dead one. The choice is one row up.
await seed(['ok8659','dead8659']);
await play(1);
const up=await st();
assert.equal(up.rows,2,'the queue holds both links ('+up.rows+')');
assert.equal(up.prevDisabled,false,'there is a row above this one, so Prev is offered ('+up.prevDisabled+')');
assert.equal(up.nextDisabled,true,'and nothing below it, so Next is not ('+up.nextDisabled+')');
says(up,CHOOSE);
notSays(up,ADD);
// The row it would have been told to add is already there: Prev reaches it and it plays.
await p.evaluate(()=>document.getElementById('mediaQueuePrev347').click());
await p.waitForTimeout(2200);
const back=await st();
assert.equal(back.err,null,'the row above has no error ('+back.err+')');
assert.ok(back.dur>4,'and really plays ('+back.dur+'s)');

// Shape 2: a dead link with a good link behind it - 5770's own shape, unchanged.
await seed([]);
await seed(['dead8659','ok8659']);
await play(0);
const down=await st();
assert.equal(down.nextDisabled,false,'a row sits below, so Next is offered ('+down.nextDisabled+')');
says(down,CHOOSE);
notSays(down,ADD);

// Shape 3: the dead link alone - nothing to choose in either direction.
await seed([]);
await seed(['dead8659']);
await play(0);
const alone=await st();
assert.equal(alone.rows,1,'the queue holds only the dead link ('+alone.rows+')');
assert.equal(alone.prevDisabled,true,'nothing above it ('+alone.prevDisabled+')');
assert.equal(alone.nextDisabled,true,'nothing below it ('+alone.nextDisabled+')');
says(alone,ADD);
notSays(alone,CHOOSE);
console.log('round 8659 ok, console errors:',errors.length);
});
