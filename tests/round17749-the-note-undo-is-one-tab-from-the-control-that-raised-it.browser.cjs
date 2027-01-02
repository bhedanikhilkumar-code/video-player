// Round 17749: one Tab from the control that raised a note lands on the note's Undo chip.
//
// Measured on main: after Clear watched the note sits at the end of the body as a popover, so its Undo chip is the last
// focusable on the page - one Tab from the button goes to the next chip in the card and the undo is 120 Tabs away. The
// note now sits right after the control that raised it in the DOM (it still paints as a popover, so nothing moves on
// screen) and its Undo chip is its first focusable, ahead of Dismiss.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const seed = (p) => p.evaluate(() => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, langPick360: true, histCap395: 20 }));
  const now = Date.now();
  const mk = (id, title, ts) => ({ id, title, ts, t: 600, dur: 600, done: true });
  localStorage.setItem('vp-library.v1', JSON.stringify({
    queue: [0, 1, 2].map((i) => mk('q' + i + 'abcdefghi', 'Queued ' + i, now - i * 60000)), queuePos: 0,
    favs: [], later: [],
    hist: [0, 1, 2].map((i) => mk('h' + i + 'abcdefghi', 'Watched ' + i, now - i * 60000)),
  }));
});

const who = (p) => p.evaluate(() => {
  const a = document.activeElement;
  return a ? { tag: a.tagName.toLowerCase(), id: a.id || null, cls: (typeof a.className === 'string' ? a.className : '').slice(0, 26), label: a.getAttribute && a.getAttribute('aria-label'), inToast: !!(a.closest && a.closest('#vpToast')) } : null;
});

const noteState = (p) => p.evaluate(() => {
  const el = document.getElementById('vpToast');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    open: el.matches(':popover-open'),
    inBody: document.body.contains(el),
    rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
    vh: window.innerHeight,
    text: (el.querySelector('.vp-toast-text3391') || {}).textContent || null,
    firstButton: el.querySelector('button') ? (el.querySelector('button').className || el.querySelector('button').id) : null,
  };
});

module.exports = harness(async ({ p, boot }) => {
  await seed(p);
  await boot();
  await p.waitForTimeout(2400);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(600);

  // (a) the note from the queue's Clear watched
  await p.locator('#clearPlayedBtn').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  const note1 = await noteState(p);
  assert.ok(note1 && note1.open, 'premise: the note is showing as a popover: ' + JSON.stringify(note1));
  assert.ok(note1.rect.y > note1.vh / 2 && note1.rect.h > 20, 'premise: it paints at the bottom of the viewport: ' + JSON.stringify(note1.rect));
  await p.keyboard.press('Tab');
  const tab1 = await who(p);
  assert.ok(tab1 && /vp-undo/.test(tab1.cls || ''), 'one Tab from the button lands on the Undo chip: ' + JSON.stringify(tab1));
  assert.ok(/Undo/.test(tab1.label || ''), 'and it is named as the undo: ' + JSON.stringify(tab1));

  // (b) the note's own controls are still all reachable, Dismiss after the undo
  await p.keyboard.press('Tab');
  const tab2 = await who(p);
  assert.strictEqual(tab2 && tab2.id, 'vpToastClose', 'the next Tab reaches Dismiss: ' + JSON.stringify(tab2));

  // (c) pressing it undoes the clear, and the note still says so
  await p.keyboard.press('Shift+Tab');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  const restored = await p.evaluate(() => ({
    rows: document.querySelectorAll('#queueList li.lib-item').length,
    note: (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || null,
    focusInToast: !!(document.activeElement && document.activeElement.closest && document.activeElement.closest('#vpToast')),
    focusId: document.activeElement ? document.activeElement.id : null,
  }));
  assert.strictEqual(restored.rows, 3, 'the undo put the queue back: ' + JSON.stringify(restored));
  assert.ok(/Queue restored/.test(restored.note || ''), 'and the note says so: ' + JSON.stringify(restored));

  // (d) a note raised from a row control inside a card behaves the same
  await p.evaluate(() => { document.getElementById('vpToastClose') && document.getElementById('vpToastClose').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => {
    const row = document.querySelector('#histList li.lib-item');
    const b = row && row.querySelector('.lib-act-remove');
    if (b) b.setAttribute('data-probe17749', '1');
  });
  await p.locator('[data-probe17749="1"]').focus();
  await p.keyboard.press('Enter');
  await p.waitForTimeout(700);
  await p.keyboard.press('Tab');
  const rowTab = await who(p);
  assert.ok(rowTab && /vp-undo/.test(rowTab.cls || ''), 'a row note\'s Undo is one Tab away too: ' + JSON.stringify(rowTab));
  const note2 = await noteState(p);
  assert.ok(note2 && note2.open && note2.inBody, 'the note still paints: ' + JSON.stringify(note2));
  assert.ok(note2.rect.y > note2.vh / 2 && note2.rect.h > 20, 'and still at the bottom of the viewport, inside a card or not: ' + JSON.stringify(note2.rect));

  console.log('PASS the note\'s Undo chip is one Tab away from the control that raised it');
}).catch(e => { console.error(e); process.exitCode = 1; });
