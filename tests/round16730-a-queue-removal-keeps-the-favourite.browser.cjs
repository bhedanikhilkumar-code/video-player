/* Round (w6): removing a row from the queue marked the video as dropped for every list, so the same video disappeared from
   Favourites and Watch later - and the undo brought the queue row back and left the favourite gone. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'clip1abcdef', title: 'Alpha clip' }, { id: 'clip2abcdef', title: 'Beta clip' }],
      favs: [], later: [], hist: [],
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);
  const st = () => p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { q: (l.queue || []).map((r) => r.title), f: (l.favs || []).map((r) => r.title), la: (l.later || []).map((r) => r.title) };
  });
  const note = () => p.evaluate(() => {
    const h = document.getElementById('vpToast');
    if (!h || !h.classList.contains('show')) return '';
    const t = h.querySelector('.vp-toast-text3391');
    return t ? (t.innerText || '').replace(/\s+/g, ' ').trim() : '';
  });
  const clickIn = (vid, re) => p.evaluate(({ v, src }) => {
    const li = document.querySelector('#queueList li[data-vid="' + v + '"]');
    if (!li) return 'no row';
    const b = [...li.querySelectorAll('button')].find((x) => new RegExp(src).test(x.getAttribute('aria-label') || x.textContent || ''));
    if (!b) return 'no chip';
    b.click();
    return 'clicked';
  }, { v: vid, src: re.source });

  // A favourite and a Watch later row made through the UI, on the same video the queue holds.
  assert.equal(await clickIn('clip1abcdef', /favourite/i), 'clicked', 'the row has a favourite chip');
  await p.waitForTimeout(500);
  const before = await st();
  assert.deepEqual(before.f, ['Alpha clip'], 'the video is a favourite before the removal: ' + JSON.stringify(before));

  // The removal: the queue row goes, the other lists keep the video.
  assert.equal(await clickIn('clip1abcdef', /^Remove/i), 'clicked', 'the row has a Remove chip');
  await p.waitForTimeout(800);
  const after = await st();
  console.log('after remove: ' + JSON.stringify({ store: after, note: await note() }));
  assert.deepEqual(after.q, ['Beta clip'], 'the row is out of the queue: ' + JSON.stringify(after));
  assert.deepEqual(after.f, ['Alpha clip'], 'the favourite is still there: ' + JSON.stringify(after));

  // The undo: the queue row comes back and the other lists are untouched.
  await p.evaluate(() => { const a = document.activeElement; if (a && a.blur) a.blur(); });
  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1200);
  const undone = await st();
  console.log('after undo: ' + JSON.stringify({ store: undone, note: await note() }));
  assert.deepEqual(undone.q, ['Alpha clip', 'Beta clip'], 'the queue row is back: ' + JSON.stringify(undone));
  assert.deepEqual(undone.f, ['Alpha clip'], 'the favourite is still there after the undo: ' + JSON.stringify(undone));
});
