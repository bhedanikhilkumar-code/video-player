// Round 17573 (lane w27): the continue-chip pass scans only what changed.
//
// Measured on the base at 390x844 with twelve characters typed into the library search: the continue row's Remove-chip
// pass answered every mutation batch with a whole-document querySelectorAll for '#continueList li.lib-item' - 17 scans
// in that one burst. It now reads the batch it was handed, and the one whole-document scan left is the boot pass.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const SEL = '#continueList li.lib-item';
  const name = 'Round Trip Through The Northern Hills';

  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1800);

  await p.evaluate((sel) => {
    window.__scan = { [sel]: 0 };
    const dq = Document.prototype.querySelectorAll;
    Document.prototype.querySelectorAll = function (s) {
      if (String(s) === sel) window.__scan[sel]++;
      return dq.call(this, s);
    };
  }, SEL);

  // a continue row that arrives after boot
  await p.evaluate((n) => {
    const ul = document.getElementById('continueList');
    if (!ul) return;
    const li = document.createElement('li');
    li.className = 'lib-item';
    li.innerHTML = '<span class="lib-open"><span><span>' + n + '</span></span></span><button class="chip" type="button">Remove</button>';
    ul.appendChild(li);
  }, name);
  const named = await p.waitForFunction((n) => {
    const row = Array.from(document.querySelectorAll('#continueList li.lib-item')).find((li) => (li.textContent || '').indexOf(n) >= 0);
    if (!row) return false;
    const chip = Array.from(row.querySelectorAll('button.chip')).find((c) => (c.textContent || '').trim() === 'Remove');
    return !!(chip && (chip.getAttribute('aria-label') || '') === 'Remove: ' + n);
  }, name, { timeout: 20000 }).then(() => true).catch(() => false);
  assert.ok(named, 'a continue row added after boot gets its Remove chip named');

  await p.evaluate((sel) => { window.__scan[sel] = 0; }, SEL);
  await p.locator('#libSearch').click();
  for (const ch of 'abcdefghijkl') await p.keyboard.type(ch, { delay: 40 });
  await p.waitForTimeout(900);
  const count = await p.evaluate((sel) => window.__scan[sel], SEL);
  console.log('whole-document scans for twelve keys: ' + count);
  assert.ok(count <= 2, 'the continue-chip pass does not scan the whole document per keystroke: ' + count);

  // and it still answers a row that arrives after the typing
  await p.evaluate((n) => {
    const ul = document.getElementById('continueList');
    if (!ul) return;
    const li = document.createElement('li');
    li.className = 'lib-item';
    li.innerHTML = '<span class="lib-open"><span><span>' + n + ' After</span></span></span><button class="chip" type="button">Remove</button>';
    ul.appendChild(li);
  }, name);
  const late = await p.waitForFunction(() => {
    return Array.from(document.querySelectorAll('#continueList li.lib-item')).some((li) => {
      const chip = Array.from(li.querySelectorAll('button.chip')).find((c) => (c.textContent || '').trim() === 'Remove');
      return !!(chip && /^Remove: .+ After$/.test(chip.getAttribute('aria-label') || ''));
    });
  }, null, { timeout: 15000 }).then(() => true).catch(() => false);
  assert.ok(late, 'a continue row added after the typing still gets its chip named');
});
