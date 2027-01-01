// Round 14037 (w19): clearing the queue or the history asks first, because the undo does not survive a reload.
// Measured before this round: Clear queue emptied three queued videos on the click with no confirm, and the undo button
// that appears is gone after a reload - clear, reload, and the queue is empty with no way back (Alt+Z does nothing).
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require(R + 'fake-player-iframe.cjs');
  const play = require(R + 'play-link.cjs');
  await p.setViewportSize({ width: 390, height: 844 });
  await p.context().route('**/oembed**', (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ title: 'Fake player video', author_name: 'Probe' }) }));
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await boot();
  await fake.install(p);
  for (const u of ['https://www.youtube.com/watch?v=aaaaaaaaaaa', 'https://www.youtube.com/watch?v=bbbbbbbbbbb', 'https://www.youtube.com/watch?v=ccccccccccc']) {
    await play.playLink(p, { url: u, installed: true });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('queueBtn'); if (b) b.click(); });
    await p.waitForTimeout(500);
  }

  const qlen = () => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (v.queue || []).length; });
  const order = () => p.evaluate(() => { const v = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); return (v.queue || []).map((x) => x && x.id); });
  // The toast advertises the keyboard shortcut, so the guard uses it: the undo is
  // a chip inside a toast that expires, and a click that races the toast is not
  // the path a person takes. Presence is polled on its own, 200 ms up to 3 s.
  const undoOffered = async () => {
    for (let i = 0; i < 15; i += 1) {
      const seen = await p.evaluate(() => {
        const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
        return [...document.querySelectorAll('[class*=toast],[class*=vp-drain],.chip,button,a')].filter(vis)
          .some((x) => /undo/i.test(x.textContent || ''));
      });
      if (seen) return true;
      await p.waitForTimeout(200);
    }
    return false;
  };
  const undoViaKey = async () => {
    await p.keyboard.press('Alt+KeyZ');
    await p.waitForTimeout(300);
  };
  const ask = () => p.evaluate(() => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    if (!box) return null;
    return { text: box.textContent.trim().slice(0, 120), buttons: [...box.querySelectorAll('button')].map((b) => b.textContent.trim()) };
  });
  const press = (label) => p.evaluate((lbl) => {
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.width > 0; };
    const box = [...document.querySelectorAll('dialog,[role=dialog],.sheet,.modal,[class*=confirm],#vpAskBg')].filter(vis)[0];
    if (!box) return 'no box';
    const b = [...box.querySelectorAll('button')].filter(vis).find((x) => new RegExp('^' + lbl + '$', 'i').test((x.textContent || '').trim()));
    if (!b) return 'no ' + lbl;
    b.click(); return 'pressed ' + lbl;
  }, label);

  const beforeOrder = await order();
  const before = await qlen();
  assert.equal(before, 3, 'three videos are queued before the clear: ' + before);

  await p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const asked = await ask();
  assert.ok(asked, 'clearing the queue asks first: ' + JSON.stringify(asked));
  await press('cancel');
  await p.waitForTimeout(700);
  const afterCancel = await qlen();
  const cancelOrder = await order();
  assert.equal(afterCancel, 3, 'and Cancel leaves the queue alone: ' + afterCancel);
  assert.deepEqual(cancelOrder, beforeOrder, 'Cancel leaves the queue in the same order: ' + JSON.stringify(cancelOrder));

  await p.evaluate(() => { const b = document.getElementById('clearQueueBtn'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const askedAgain = await ask();
  assert.ok(askedAgain, 'the second press asks again: ' + JSON.stringify(askedAgain));
  await press('clear');
  await p.waitForTimeout(900);
  const afterClear = await qlen();
  assert.equal(afterClear, 0, 'and confirming clears it: ' + afterClear);
  const undoOfferedNow = await undoOffered();
  assert.ok(undoOfferedNow, 'the undo is still offered after a confirmed clear');
  await undoViaKey();
  await p.waitForTimeout(1200);
  const afterUndo = await order();
  assert.deepEqual(afterUndo, beforeOrder, 'and it puts the same three back in the same order: ' + JSON.stringify(afterUndo));

  // the history clear asks the same way
  await boot();
  await p.evaluate(() => { const b = document.getElementById('clearHistBtn'); if (b) { b.scrollIntoView({ block: 'center' }); b.click(); } });
  await p.waitForTimeout(700);
  const histAsk = await ask();
  assert.ok(histAsk, 'clearing the history asks first too: ' + JSON.stringify(histAsk));
  assert.ok(/history/i.test(histAsk.text), 'and it says what it is clearing: ' + histAsk.text);
  await press('cancel');
  await p.waitForTimeout(600);
  console.log('PASS clear-confirm asked=' + JSON.stringify(asked.text) + ' cancel=' + afterCancel + ' cleared=' + afterClear + ' undo=' + JSON.stringify(afterUndo) + ' history=' + JSON.stringify(histAsk.text));
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
