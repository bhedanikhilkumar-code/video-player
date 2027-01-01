// Round 10757 (w12): the rest card's clock lived only in the tab that opened it.
//
// The Take a break block's own header says "Nothing is saved", and that is the one thing that makes it unlike every other
// timer in the app: the sleep timer keeps its end in vp-sleep-end.v1 and comes back counting after a reload, while the
// break vanished with the page. A person who asked for five minutes off, and reloaded or came back to the app after the
// phone put it away, found no card, no video and no word about the minutes they were still owed - the break was simply
// cancelled by a reload, which is the one thing a timer must not let happen.
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  // Round 17514 (w12): the note a reload writes is on screen for its own two seconds while the page is still settling, and
  // a poll that starts after the card has been read can lose that race on a loaded box - measured: the note was written
  // ("init" mutation showing "Your break is still counting down.") and cleared 2.0 s later, and the poll read "". So every
  // note is recorded as it is written, from the first moment the document parses, and the assertion reads the record.
  await p.addInitScript(() => {
    window.__vpNotesRec = [];
    const hook = () => {
      const el = document.getElementById('vpToast');
      if (!el || el.__notesHooked) return;
      el.__notesHooked = true;
      const take = () => { const t = (el.textContent || '').replace(/\s+/g, ' ').trim(); if (t) window.__vpNotesRec.push(t); };
      take();
      new MutationObserver(take).observe(el, { childList: true, characterData: true, subtree: true });
    };
    document.addEventListener('DOMContentLoaded', hook);
    setInterval(hook, 100);
  });
  const card = () => p.evaluate(() => {
    const c = document.getElementById('vpBreak');
    return c ? { h3: c.querySelector('h3').textContent, p: c.querySelector('p').textContent } : null;
  });
  const note = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return (t ? t.textContent : '').replace(/\s+/g, ' ').trim(); });
  const waitNote = async (re) => {
    let s = '';
    for (let i = 0; i < 30; i++) { s = await note(); if (re.test(s)) return s; await p.waitForTimeout(300); }
    return s;
  };

  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);
  assert.equal(await p.locator('#lpVideo').evaluate(v => v.paused), false, 'the file is playing before the break');

  // five minutes, asked for with the chip
  await p.evaluate(() => document.getElementById('takeBreakBtn301').click());
  await p.waitForTimeout(400);
  await p.fill('.vp-ask-in', '5');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(900);
  const opened = await card();
  assert.ok(opened, 'the break opens a card');
  assert.match(opened.h3, /^Break time - (4:5\d|5:00)$/, 'and counts five minutes (' + opened.h3 + ')');
  assert.equal(await p.locator('#lpVideo').evaluate(v => v.paused), true, 'the file it paused is paused');

  // the page reloads with most of the break still to run
  await boot();
  await p.waitForTimeout(1200);
  const back = await card();
  assert.ok(back, 'the break is still running, so its card comes back after a reload');
  assert.match(back.h3, /^Break time - (4:5\d|5:00)$/, 'counting the time that is actually left (' + back.h3 + ')');
  assert.equal(back.p, 'Rest a little - the video waits paused.', 'with the sentence it promises');
  const rec = await p.evaluate(() => (window.__vpNotesRec || []).join(' | '));
  assert.match(rec, /Your break is still counting down\./, 'and the app says the break is still running (notes seen: ' + rec + ')');

  // the time it promised arrives: the card closes, says so, and starts nothing (the reload left nothing playing)
  await p.evaluate(() => { const real = Date.now; const ahead = real() + 6 * 60000; Date.now = () => ahead; });
  await p.waitForFunction(() => !document.getElementById('vpBreak'), null, { timeout: 8000 });
  await p.waitForTimeout(500);
  assert.equal(await card(), null, 'the card closes when the break is over');
  assert.match(await waitNote(/Break over - welcome back!/), /Break over - welcome back!/, 'and says the break is over');
  assert.equal(await p.locator('#lpVideo').evaluate(v => v.paused), true, 'without starting a video the reload did not leave playing');
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-break301.v1')), null, 'and the stamp is gone with the break');

  // a break that ran out while the page was closed does not come back
  await p.evaluate(() => localStorage.setItem('vp-break301.v1', String(new Date().getTime() - 60000)));
  await boot();
  await p.waitForTimeout(1200);
  assert.equal(await card(), null, 'a break whose time has passed does not come back');
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-break301.v1')), null, 'and its stamp is cleared, so it cannot come back later');

  // and a page opened with no break running shows no card at all
  await boot();
  await p.waitForTimeout(900);
  assert.equal(await card(), null, 'a page opened with no break running shows no card');
  console.log('PASS: the break keeps its clock across a reload - the card comes back with the minutes that are left, ends when they run out, and a break that ran out while the page was closed stays gone.');
}).catch(e => { console.error(e && e.stack || e); process.exitCode = 1; });

