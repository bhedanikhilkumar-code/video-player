// Round 8814: Back and Forward say where the playhead already is when the step cannot move it.
// Measured before this on a 35s clip: Back 10 from 0:00 moved 0.00s and toasted "Back 10 seconds"; Forward 30 from
// the end moved 0.00s and toasted "Forward 30 seconds". At an end the card claimed an action that did not happen.
// Every move that does happen keeps its distance sentence, and no chip's clamping changes - only what is said at
// the boundary. Round 7577 set the same pattern for Halve at the loop floor.
// Run: NODE_PATH=/tmp/vp549-deps/node_modules node tests/round8814-steps-at-the-ends.browser.cjs
const assert=require('node:assert/strict');
const run=require('./round445-harness.cjs');
const {waitForNote}=require('./toast-reading.cjs');
run(async({p,boot,pick,files,errors})=>{
  /* Stale structural pin (downloader): this read the live region's role and aria-live off the toast HOST. Round 14030
     (w16) moved the region onto the message span inside the host - measured here on the tip at 2026-01-01 01:16 IST: the
     note arrived and said exactly the right words, and the guard failed with "the sentence is in the live region the toast
     owns (role=null)", because role="status" and aria-live="polite" now sit on the span the words are painted into
     (app-1: role="status" on .vp-toast-text3391, with aria-atomic="true"). The region is read where the app puts it, and the
     claim is asserted more strongly than before: the sentence itself has to be INSIDE that region. */
  const st=()=>p.evaluate(()=>{
    const v=document.querySelector('#lpVideo'),t=document.getElementById('vpToast');
    const lr=t?t.querySelector('[role="status"],[aria-live]'):null;
    return {t:+v.currentTime.toFixed(2),dur:+v.duration.toFixed(2),
      toast:(t?t.textContent.replace(/\s+/g,' ').trim():''),
      role:lr?lr.getAttribute('role'):null,live:lr?lr.getAttribute('aria-live'):null,
      liveText:lr?(lr.textContent||'').replace(/\s+/g,' ').trim():null};
  });
  const at=async(x)=>{await p.evaluate(v=>{document.querySelector('#lpVideo').currentTime=v;},x);await p.waitForTimeout(250);};
  const quiet=()=>p.waitForFunction(()=>{
    const el=document.getElementById('vpToast');
    return !el||!el.classList.contains('show');
  },null,{timeout:20000});
  const press=async(id,note)=>{
    await quiet();
    await p.evaluate(i=>document.getElementById(i).click(),id);
    const text=await waitForNote(p,note);
    return {...await st(),toast:text};
  };

  await boot(); await pick([files[0]]); await p.waitForTimeout(700);

  // 1. at the start: nothing moves, and the card says where the playhead is
  await at(0);
  let s=await press('lpBack10Btn',/^Already at the start\.$/);
  assert.equal(s.t,0,'Back 10 at the start moves nothing ('+s.t+')');
  assert.equal(s.toast,'Already at the start.','and says where the playhead already is: "'+s.toast+'"');
  assert.equal(s.role,'status','the sentence is in the live region the toast owns (role='+s.role+')');
  assert.equal(s.live,'polite','which is a polite live region (aria-live='+s.live+')');
  assert.equal(s.liveText,'Already at the start.','and the sentence is the text of that region, not of the buttons beside it: "'+s.liveText+'"');

  // 2. the same for another chip in the family, so this is the rule rather than one chip
  s=await press('lpBack5Btn',/^Already at the start\.$/);
  assert.equal(s.t,0,'Back 5 at the start moves nothing ('+s.t+')');
  assert.equal(s.toast,'Already at the start.','and says the same thing: "'+s.toast+'"');

  // 3. at the end: nothing moves, and the card says so
  await at(s.dur);
  s=await press('lpFwd30Btn',/^Already at the end\.$/);
  assert.ok(Math.abs(s.t-s.dur)<0.05,'Forward 30 at the end moves nothing ('+s.t+' of '+s.dur+')');
  assert.equal(s.toast,'Already at the end.','and says where the playhead already is: "'+s.toast+'"');
  s=await press('lpFwd10Btn',/^Already at the end\.$/);
  assert.equal(s.toast,'Already at the end.','the same for another forward chip: "'+s.toast+'"');

  // 4. a move that does happen keeps its own distance sentence, and still clamps at the end
  await at(15);
  s=await press('lpBack10Btn',/^Back 10 seconds$/);
  assert.ok(Math.abs(s.t-5)<0.2,'Back 10 from 0:15 moves ten seconds ('+s.t+')');
  assert.equal(s.toast,'Back 10 seconds','and still says the distance: "'+s.toast+'"');
  await at(s.dur-2);
  s=await press('lpFwd30Btn',/^Forward 30 seconds$/);
  assert.ok(Math.abs(s.t-s.dur)<0.05,'Forward 30 near the end still clamps to the end ('+s.t+' of '+s.dur+')');
  assert.equal(s.toast,'Forward 30 seconds','and says the distance it was asked for, because something happened: "'+s.toast+'"');

  // 5. one more move in the middle, so the round cannot pass by going quiet everywhere
  await at(20);
  s=await press('lpFwd5Btn',/^Forward 5 seconds$/);
  assert.ok(Math.abs(s.t-25)<0.2,'Forward 5 from 0:20 moves five seconds ('+s.t+')');
  assert.equal(s.toast,'Forward 5 seconds','with its distance: "'+s.toast+'"');

  assert.deepEqual(errors,[]);
  console.log('PASS Back and Forward say "Already at the start." and "Already at the end." when the step cannot move, in the live region, and keep their distance sentence for every move that happens');
});
