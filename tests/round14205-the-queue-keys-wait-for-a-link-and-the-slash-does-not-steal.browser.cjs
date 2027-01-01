// Round 14205 (queue lane): the queue keys the sheet qualifies "with a link open", measured on 2026-12-25 and pinned so no
// lane can quietly break the qualifier. Nothing in the page changes: every case below was measured true first.
//   - with a local FILE open, n / p / e / z / w leave a three-row queue exactly as it was - nothing added, nothing removed;
//   - with a local file open, q turns picture-in-picture on, as its row says, and / puts focus in the library search box
//     without eating a slash typed into it;
//   - with nothing open at all, the same five keys still change nothing, q answers "Not playing from the queue - here it
//     is." and / still reaches the search box.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();  // round 14653: the /tmp fixture this guard names, written if missing
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const LIB = { queue: [
    { id: 'AAAAAAAAAAA', title: 'Queue A' },
    { id: 'BBBBBBBBBBB', title: 'Queue B' },
    { id: 'CCCCCCCCCCC', title: 'Queue C' }
  ], fav: [], later: [] };
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, LIB);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => {
    const q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.getElementById('vpToast');
    return {
      queue: (q.queue || []).map((x) => x.title),
      fav: (q.fav || []).length,
      later: (q.later || []).length,
      toast: (t && t.classList.contains('show')) ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
      focus: (document.activeElement || {}).id || '',
      pip: !!document.pictureInPictureElement,
      search: (document.getElementById('libSearch') || {}).value
    };
  });
  const press = async (k, wait) => {
    await p.evaluate(() => document.body.focus());
    await p.keyboard.press(k);
    await p.waitForTimeout(wait || 700);
  };
  const quietKeys = async (where) => {
    for (const k of ['n', 'p', 'e', 'z', 'w']) {
      await press(k);
      const s = await state();
      assert.deepEqual(s.queue, ['Queue A', 'Queue B', 'Queue C'], k + ' ' + where + ' leaves the queue as it was');
      assert.equal(s.fav, 0, k + ' ' + where + ' adds nothing to Favourites');
      assert.equal(s.later, 0, k + ' ' + where + ' adds nothing to Watch later');
    }
  };

  // A. nothing open at all
  await quietKeys('with nothing open');
  await press('q', 800);
  let s = await state();
  assert.equal(s.toast, 'Not playing from the queue - here it is.', 'q with nothing open names that nothing is playing from the queue');
  await press('/');
  assert.equal((await state()).focus, 'libSearch', '/ puts focus in the library search box with nothing open');

  // B. a local file playing
  await p.evaluate(() => { const b = document.getElementById('libSearch'); b.value = ''; b.blur(); });
  await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
  await p.evaluate(() => { const el = document.getElementById('lpFile'); if (el) el.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(500);

  await quietKeys('with a file open');
  /* Guard's own state, measured 2026-01-01 04:29 IST: the keydown target was `libSearch` - an INPUT - so both q handlers
     skipped the key and the app rightly ignored it. A key pressed into a search box is not the app's q at all. The box is
     cleared and blurred, and the premise is asserted, so a red below is about the app and not about focus. */
  await p.evaluate(() => {
    const b = document.getElementById('libSearch');
    if (b) { b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true })); b.blur(); }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  await p.waitForTimeout(150);
  const focused = await p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.tagName) : 'none'; });
  assert.ok(!/libSearch|INPUT|TEXTAREA/.test(focused), 'premise: focus is not in a box when q is pressed: ' + focused);
  await press('q', 900);
  s = await state();
  assert.equal(s.pip, true, 'q with a file open turns picture-in-picture on');
  assert.deepEqual(s.queue, ['Queue A', 'Queue B', 'Queue C'], 'and the queue is still untouched');

  await p.evaluate(() => { const b = document.getElementById('libSearch'); b.value = 'abc'; b.dispatchEvent(new Event('input', { bubbles: true })); b.focus(); });
  await p.waitForTimeout(250);
  await p.keyboard.press('/');
  await p.waitForTimeout(500);
  s = await state();
  assert.equal(s.focus, 'libSearch', 'the slash leaves focus in the search box it is already in');
  assert.equal(s.search, 'abc/', 'and the slash is typed into the box as text, not taken as a shortcut');

  console.log('round14205: the queue keys still wait for a link, q still gives the picture, and the slash still reaches the search');
});
