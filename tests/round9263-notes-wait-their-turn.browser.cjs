// Round 9263: notes wait their turn, so the first one painted is the first one seen.
//
// A pick that ends a drill painted "Drill ended - the ladder is off and the speed went back to 1.5x." and the
// queue's own "Added 1 video - 1 file replaced" landed on the same toast element in the same task. The person
// saw only the queue's note; the sentence about their drill was gone before it was ever on screen. Measured
// with the ladder reader, the drill really did end and the speed really did go back to its base, so the defect
// was never in the drill - it was that two notes cannot share one instant.
//
// Notes now queue: one at a time, each for its own time, in the order they were painted. A note carrying a live
// Undo still replaces at once (round 165 - an Undo belongs to the newest action and has to stay reachable), and
// the queue is capped so a burst drops a mechanical confirmation before it drops a consequence.
//
// Round 9075: two sentences in this file had outlived their decisions. The drill sentence was being cut again -
// not by the queue this round built, but by the queue's own note: "Added 1 video - 1 file replaced" is raised
// through toastUndo, which paints with {now:true} and therefore jumped the line, so the person saw the import
// note and never the sentence about their drill. toastUndo now lets a note painted in the same task be seen
// first, and attaches its Undo button when it takes the line. The last step here also asserted round 165's
// replace-at-once, which round 9283 deliberately superseded - a live Undo now holds the screen - so that step
// follows the shipped rule instead of the one it was written against.
//
// For whoever writes the next one of these: a MutationObserver callback batches per task, so reading the toast
// element's current text after two notes painted in one task returns only the last one - the exact reading that
// made this defect invisible for a year of rounds. Read each mutation's added node instead, as this test does.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  await p.evaluate(() => {
    window.__painted = [];
    new MutationObserver((recs) => {
      for (const r of recs) {
        for (const n of r.addedNodes) {
          if (!n || n.nodeType !== 1 || !n.classList || !n.classList.contains('vp-toast-text3391')) continue;
          const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) window.__painted.push(t);
        }
      }
    }).observe(document.documentElement, { subtree: true, childList: true });
    window.__shown = () => {
      const el = document.getElementById('vpToast');
      const t = el && el.querySelector('.vp-toast-text3391');
      return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
    };
    window.__paintedClear = () => { window.__painted.length = 0; };
  });
  const shown = () => p.evaluate(() => window.__shown());
  const painted = () => p.evaluate(() => window.__painted.slice());
  const clearPainted = () => p.evaluate(() => window.__paintedClear());

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9263-'));
  const mk = (n) => { const f = path.join(dir, n); fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), f); return f; };
  const A = mk('turn-a.mp4');
  const B = mk('turn-b.mp4');
  const load = async (file) => {
    await p.setInputFiles('#lpFile', [file]);
    const name = path.basename(file);
    await p.waitForFunction((n) => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 1 && v.dataset.fileName276 === n;
    }, name, { timeout: 20000 });
    await p.waitForTimeout(600);
  };

  // 1. the mechanism: two notes in one task are read one after the other, in the order they were painted.
  await clearPainted();
  await p.evaluate(() => { window.toast('first note', 500); window.toast('second note', 500); });
  await p.waitForTimeout(120);
  assert.equal(await shown(), 'first note', 'the first note painted is the one on screen');
  await p.waitForTimeout(900);
  assert.equal(await shown(), 'second note', 'the second note follows it');
  const two = await painted();
  assert.deepEqual(two.slice(-2), ['first note', 'second note'], 'both were painted, in order (' + JSON.stringify(two) + ')');

  // 2. the defect that started this: a pick that ends a drill must show the drill sentence, then the queue's.
  await load(A);
  await p.evaluate(() => {
    const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 5;
    document.getElementById('lpSetA').click();
  });
  await p.waitForTimeout(250);
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 6; document.getElementById('lpSetB').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const c = [...document.querySelectorAll('#lpLadderRow7554 .chip')].find((x) => /\+10%/.test(x.textContent));
    if (c) c.click();
  });
  await p.waitForTimeout(250);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 5.6; v.play(); });
  // Round 13964 (w14): the ladder climbing IS the state this measures, so wait for it rather than for 2200 ms.
  // The assertion below is unchanged: if the climb never comes the wait fails, where the sleep used to let the
  // guard read 1x and call it a defect in the app.
  await p.waitForFunction(() => document.getElementById('lpVideo').playbackRate > 1, null, { timeout: 15000 });
  const climbed = await p.evaluate(() => Math.round(document.getElementById('lpVideo').playbackRate * 100) / 100);
  assert.ok(climbed > 1, 'the ladder climbed above 1x (' + climbed + ')');
  await clearPainted();
  await load(B);
  // Round 9376: the queue note now waits for the picked file's own outcome, so it is painted a moment after the
  // drill sentence rather than in the same instant, and by the time this test can read the line the drill sentence
  // has already had its turn. The intent of the pin is untouched - the drill sentence is still what the person sees
  // first - so it is read from the order the notes were painted in rather than from one instant. Measured with the
  // patched app, as a person sees it: "Drill ended - the ladder is off and the speed went back to 1x." at 5,650 ms
  // and "Added 1 video · 1 file replaced" at 6,124 ms.
  await p.waitForFunction(() => (window.__painted || []).some(t => /Added 1 video/.test(t)), null, { timeout: 15000 });
  const order = await painted();
  const iDrill = order.findIndex(t => /Drill ended/.test(t));
  const iAdded = order.findIndex(t => /Added 1 video/.test(t));
  assert.ok(iDrill >= 0, 'the drill sentence was painted at all (' + JSON.stringify(order) + ')');
  assert.ok(iAdded > iDrill, 'the drill sentence is painted before the queue note, so it is what the person sees first (' + JSON.stringify(order) + ')');
  const drillShown = order[iDrill];
  assert.match(drillShown, /Drill ended/, 'the drill sentence is what the person sees (' + JSON.stringify(drillShown) + ')');
  const afterDrill = order[iAdded];
  assert.match(afterDrill, /Added 1 video/, 'and the queue note follows it (' + JSON.stringify(afterDrill) + ')');
  const drillNotes = await painted();
  assert.ok(drillNotes.findIndex((t) => /Drill ended/.test(t)) < drillNotes.findIndex((t) => /Added 1 video/.test(t)),
    'the drill sentence was painted first (' + JSON.stringify(drillNotes) + ')');

  // 3. the cap: a burst drops a mechanical confirmation, never the note that names a consequence.
  //    Wait until nothing is on screen first - the queue note above carries an Undo, and an Undo note is given
  //    ten seconds on purpose, so a burst fired under it would only be testing the wait.
  await p.waitForFunction(() => {
    const el = document.getElementById('vpToast');
    return !el || !el.classList.contains('show');
  }, null, { timeout: 15000 });
  await clearPainted();
  await p.evaluate(() => {
    window.toast('m1', 300); window.toast('m2', 300); window.toast('keep note', 300, { keep: true });
    window.toast('m4', 300); window.toast('m5', 300);
  });
  // Round 13964 (w14): wait for the note the burst has to keep, not for 2200 ms. This does not make the two
  // assertions below vacuous: they read the painted history, so 'keep note' appearing is what the wait is for,
  // and m2 never appearing is still a claim about the burst, not about the last instant.
  await p.waitForFunction(() => window.__painted.some((t) => String(t).includes('keep note')), null, { timeout: 15000 });
  const burst = await painted();
  // Round 13964 (w14): the note says its own words and then what it skipped - "keep note - 1 earlier update
  // skipped" - so an exact match on 'keep note' fails on a note doing exactly what it should. Match its words,
  // not the whole line.
  assert.ok(burst.some((t) => /^keep note/.test(String(t))), 'the consequence note survives the burst (' + JSON.stringify(burst) + ')');
  assert.ok(!burst.some((t) => /^m2\b/.test(String(t))), 'a mechanical note was dropped for it (' + JSON.stringify(burst) + ')');

  // 4. round 9283 holds: a note carrying a live Undo keeps the screen and the next note waits its turn behind it,
  //    with the Undo reachable the whole time. Round 165's replace-at-once was superseded when the chip was being
  //    dragged off its own note; the waiting note is not lost, it follows when the Undo note ends.
  await p.evaluate(() => { window.toastUndo('cleared the list', () => {}, 'restored'); });
  await p.waitForTimeout(150);
  assert.equal(await shown(), 'cleared the list', 'the Undo note is up');
  await p.evaluate(() => { window.toast('after the undo', 400); });
  await p.waitForTimeout(150);
  assert.equal(await shown(), 'cleared the list', 'a live Undo keeps the line');
  assert.equal(await p.evaluate(() => !!document.getElementById('vpToast').querySelector('.vp-undo')), true,
    'and its Undo button is still on screen');
  await p.waitForFunction(() => {
    const t = document.querySelector('#vpToast .vp-toast-text3391');
    return t && /after the undo/.test(t.textContent || '');
  }, null, { timeout: 15000 });

  console.log('PASS notes wait their turn, the drill sentence is seen first, a full queue drops a confirmation and keeps a consequence, and a live Undo holds the line until its turn ends');
});
