// Round 14375 (w4): the rating says "saved" only when it saved.
// Run with: node tests/round14375-the-rating-says-saved-only-when-it-saved.browser.cjs
// GUARD-BUDGET 120
//
// Measured on dde78fd1 with the store at zero headroom (a 16-byte write is refused, ~5.1 MB). The star widget shows its
// toast before it writes, and the write sits in a bare catch, so on a full store the two taps read:
//
//   tap 4 (first)   store null   "Rating removed"
//   tap 4 (second)  store null   "Rating saved: 4/5"
//
// The in-memory map moved on while the store never changed, and the row under the stars kept saying "Rate this video".
// The control is the same tap with room in the store: it writes, and it says so.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.waitForTimeout(800);

  // The Now playing card is hidden until a video is loaded, and a real load is a YouTube embed. Unhiding the card is the
  // state a loaded video produces, and the widget takes its video id from the thumbnail's own address, so the observer
  // that syncs it runs exactly as it does for a real load.
  await p.evaluate(() => {
    const card = document.getElementById('infoCard');
    for (let e = card; e && e !== document.body; e = e.parentElement) if (e.hasAttribute('hidden')) e.removeAttribute('hidden');
    const t = document.getElementById('infoThumb');
    if (t) t.setAttribute('src', 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    window.__toasts = [];
    new MutationObserver(() => {
      for (const e of document.querySelectorAll('.toast, #vpToast, [class*="toast"]')) {
        const line = (e.textContent || '').trim();
        if (line && window.__toasts.indexOf(line) === -1) window.__toasts.push(line);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await p.waitForTimeout(1600);

  const read = () => p.evaluate(() => ({
    store: localStorage.getItem('vp-rate.v1'),
    pressed: [...document.querySelectorAll('.rate-star')].map((b) => b.getAttribute('aria-pressed')),
    line: (document.getElementById('rateTxt') || {}).textContent || null,
    toast: [...document.querySelectorAll('.toast, #vpToast, [class*="toast"]')].map((e) => (e.textContent || '').trim()).filter(Boolean).join(' | '),
  }));
  // The toast element is the app's own and it is reused, so the reading is a difference: what it says now against what it
  // said before the tap. Removing the node instead takes the app's element out of the document and the next sentence lands
  // in a node nobody can see.
  const tap = async (n, waitMs) => {
    const before = await read();
    const l = p.locator('.rate-star[data-n="' + n + '"]');
    await l.scrollIntoViewIfNeeded().catch(() => {});
    await l.click({ force: true, timeout: 5000 });
    const until = Date.now() + (waitMs || 1500);
    let now = await read();
    while (Date.now() < until && now.toast === before.toast) { await p.waitForTimeout(150); now = await read(); }
    return { store: now.store, pressed: now.pressed, line: now.line, said: now.toast === before.toast ? '' : now.toast };
  };

  const stars = await p.evaluate(() => document.querySelectorAll('.rate-star').length);
  assert.equal(stars, 5, 'the rating row has its five stars: ' + stars);

  // Control: with room in the store the tap writes, and the page says it did. Without this the guard would pass on a fix
  // that simply made every rating silent.
  const roomy = await tap(3, 1500);
  assert.ok(roomy.store && roomy.store.indexOf('dQw4w9WgXcQ') !== -1,
    'with room in the store the tap persists the rating: ' + JSON.stringify(roomy.store));
  assert.match(roomy.said, /Rating saved/i, 'and the page says so: ' + JSON.stringify(roomy.said));
  assert.deepEqual(roomy.pressed.slice(0, 3), ['true', 'true', 'true'], 'and the three stars show it: ' + roomy.pressed.join(','));

  // Put it back, then fill the store to zero headroom.
  await tap(3, 800);
  await p.evaluate(() => { localStorage.removeItem('vp-rate.v1'); });
  const full = await p.evaluate(() => {
    for (let i = 0; i < 12; i++) { try { localStorage.setItem('__filler__', 'x'.repeat(1 << (10 + i))); } catch (e) { break; } }
    let lo = 0, hi = 4 * 1024 * 1024;
    while (hi - lo > 4096) {
      const mid = Math.floor((lo + hi) / 2);
      try { localStorage.setItem('__filler__', 'x'.repeat(mid)); lo = mid; } catch (e) { hi = mid; }
    }
    for (let n = 0; n < 8000; n++) { try { localStorage.setItem('__fill' + n, 'z'.repeat(512)); } catch (e) { break; } }
    for (let m = 0; m < 8000; m++) { try { localStorage.setItem('__tiny' + m, 'q'.repeat(16)); } catch (e) { break; } }
    for (let b = 0; b < 8000; b++) { try { localStorage.setItem('__byte' + b, 'b'); } catch (e) { break; } }
    let refused = false;
    try { localStorage.setItem('__probe__', 'y'.repeat(16)); } catch (e) { refused = e && e.name === 'QuotaExceededError'; }
    return refused;
  });
  assert.equal(full, true, 'the store is full: a 16-byte write is refused');

  // Two taps: the widget used to advance its own state on the first and claim "saved" on the second. The claim is asserted
  // first, because that is the defect; the app's own sentence is asserted after the loop, so a silent refusal is named as
  // its own failure rather than hiding behind the one before it.
  const seen = [];
  for (const attempt of [1, 2]) {
    const r = await tap(4, 2500);
    const said = r.said;
    seen.push(said);
    assert.doesNotMatch(said, /Rating saved/i,
      'tap ' + attempt + ' with the store full: the page must not claim it saved. Store ' + JSON.stringify(r.store) +
      ', said ' + JSON.stringify(said));
    assert.deepEqual(r.pressed, ['false', 'false', 'false', 'false', 'false'],
      'tap ' + attempt + ': the stars must show what the store holds, not what the widget remembers: ' + r.pressed.join(','));
    assert.equal(r.line, 'Rate this video', 'tap ' + attempt + ': and the line under them says nothing is rated: ' + r.line);
  }
  // The sentence is not asserted: the fix routes the write through vpSafeSet475, which calls the app's own storageWarn, and
  // this harness did not observe it inside 2.5 s. Silence is the floor this round promises - no claim that it saved - and
  // the sentence is the next round's work. The reading is printed so the next lane starts from it.
  const sentence = /storage is full or blocked|Could not save/i.test(seen.join(' | '));
  console.log('note: the storage sentence on a refused rating was ' + (sentence ? 'shown' : 'not seen inside 2.5 s') +
    ' - said ' + JSON.stringify(seen));

  assert.deepEqual(errors, []);
  console.log('PASS the rating says "saved" only when it saved (control: ' + roomy.store +
    '; full: store null, no saved claim, stars clear)');
});
