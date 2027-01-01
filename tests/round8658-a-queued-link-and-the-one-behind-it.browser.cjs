const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const assert=require('node:assert/strict');
require('./round538-harness.cjs')(async({p,c,errors})=>{
// Round 8658: a queued link that cannot play, and whether the queue holds another one after it. 5770 built the split -
// "Add another link" when mediaQueueNext347 is greyed out, "Choose another link" when it is not - and 8605 put the
// transfer fact in front of it. The two sentences had only ever been read from whichever shape a probe happened to
// produce, so this drives BOTH on their own path, in this order: a dead link with a good link behind it, then the same
// dead link alone, each with its own failure event, and each asserted against its own Next button.
// What it pins: the sentence a person reads is the one their Next button can act on. Next's availability is checked
// against the queue it belongs to (a real row behind it, or none), the sentence is checked against that availability so
// it cannot appear with the wrong Next state, the queue status line and the recovery card are checked against the
// session line, and in the two-row shape Next is really pressed to show the good link plays - an enabled flag that
// opens nothing would otherwise pass.
// Falsified by moving Next, not the words, and all three went red on the shape named:
// 1. Next left enabled on the last row (the queue paint's own disabled expression at line 55595 made always-false):
//    the one-link shape failed at "with nothing behind it Next is greyed out". Measured under that mutation, the
//    one-link sentence read "Choose another link" - so the sentence really does follow Next, which is why the check
//    that matters is Next against the queue (a row behind it or not), and the sentence against Next on top of that.
// 2. Next forced disabled on a row that has one behind it: the two-row shape failed at "a link really sits behind
//    this one, so Next is enabled", and the sentence followed it to "Add another link".
// 3. The two sentences swapped in the session line alone: red at "two rows: the session line says Choose another
//    link". That proves the words are read, and nothing more - it is not the falsification above.
// Not pinned here, and reported to the parent as a separate finding: a dead link that is the LAST row while good rows
// sit ABOVE it. 5770 asks Next alone, so that shape says "Add another link" with a link one row up that Prev can
// reach and the row list can click - reachable by playing a good link and then a dead last one. Pinning it would
// record advice the queue contradicts, so this round stops short of that shape.
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'vp-8658-'));
const f=path.join(dir,'good.mp4');
cp.execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=15','-t','6','-f','lavfi','-i','sine=frequency=440','-t','6','-c:v','libx264','-preset','ultrafast','-crf','40','-c:a','aac','-movflags','+faststart','-y',f]);
const full=fs.readFileSync(f);
await c.route('**/__ok8658.mp4',r=>r.fulfill({status:200,contentType:'video/mp4',headers:{'Accept-Ranges':'bytes'},body:full}));
await c.route('**/__dead8658.mp4',r=>r.fulfill({status:404,headers:{'content-type':'text/html'},body:'no'}));
const ADD='Add another link', CHOOSE='Choose another link';
const st=()=>p.evaluate(()=>{
  const t=id=>{const e=document.getElementById(id);return e?(e.textContent||'').trim():'';};
  const v=document.getElementById('lpVideo');
  const rows=[...document.querySelectorAll('#mediaLinkQueueRows347 li')];
  return {session:t('lpSessionMsg'),queue:t('mediaQueueMsg347'),card:t('recoveryMsg346'),cardPos:t('recoveryPosition346'),
    nextDisabled:document.getElementById('mediaQueueNext347').disabled,
    prevDisabled:document.getElementById('mediaQueuePrev347').disabled,
    rows:rows.length,err:v?v.error?v.error.code:null:null,
    dur:v&&isFinite(v.duration)?Math.round(v.duration*10)/10:null,
    t:v?Math.round((v.currentTime||0)*10)/10:null};
});
// The invariant: every surface that describes this failure says the sentence its own Next button can act on.
const pairsWith=(s,where)=>{
  const want=s.nextDisabled?ADD:CHOOSE, other=s.nextDisabled?CHOOSE:ADD;
  for(const [label,text] of [['session line',s.session],['queue status',s.queue],['recovery card',s.card]]){
    assert.ok(text.includes(want),where+': the '+label+' says "'+want+'" ('+text+')');
    assert.ok(!text.includes(other),where+': the '+label+' does not say "'+other+'" ('+text+')');
  }
};
const seed=async list=>{await p.evaluate(o=>window.__vpMediaQueue349.replace(o.list),{list:list.map(n=>({url:origin+'/__'+n+'.mp4',name:n}))});await p.waitForTimeout(300);};
const play=async i=>{await p.evaluate(n=>document.querySelectorAll('#mediaLinkQueueRows347 li button[data-media-action="play"]')[n].click(),i);
  await p.waitForFunction(()=>!!document.getElementById('lpVideo').error,null,{timeout:20000});await p.waitForTimeout(700);};
const origin=await p.evaluate(()=>location.origin);

// Shape 1 of 2: a dead link with a good link behind it. Next is real, so the sentence must offer a choice.
await seed(['dead8658','ok8658']);
await play(0);
const hasNext=await st();
assert.equal(hasNext.rows,2,'the queue holds both links ('+hasNext.rows+')');
assert.equal(hasNext.nextDisabled,false,'a link really sits behind this one, so Next is enabled ('+hasNext.nextDisabled+')');
pairsWith(hasNext,'two rows');
assert.match(hasNext.cardPos,/has not played yet/,'and nothing claims it played ('+hasNext.cardPos+')');
// Next is pressed for real: the good link plays, which is what "Choose another link" promised was possible.
await p.evaluate(()=>document.getElementById('mediaQueueNext347').click());
await p.waitForTimeout(2200);
const moved=await st();
assert.equal(moved.err,null,'the next link has no error ('+moved.err+')');
assert.ok(moved.dur>4,'and really plays ('+moved.dur+'s)');
assert.ok(!/could not play/.test(moved.queue),'the failure line is gone with the link it belonged to ('+moved.queue+')');

// Shape 2 of 2: the same dead link alone. Nothing behind it, so there is nothing to choose.
await seed([]);
await seed(['dead8658']);
await play(0);
const alone=await st();
assert.equal(alone.rows,1,'the queue holds only the dead link ('+alone.rows+')');
assert.equal(alone.nextDisabled,true,'with nothing behind it Next is greyed out ('+alone.nextDisabled+')');
assert.equal(alone.prevDisabled,true,'and nothing sits above it either ('+alone.prevDisabled+')');
pairsWith(alone,'one row');
assert.match(alone.card,/could not be played/,'the card is up for this failure ('+alone.card+')');
console.log('round 8658 ok, console errors:',errors.length);
});
