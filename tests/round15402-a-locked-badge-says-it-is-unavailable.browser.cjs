// GUARD-BUDGET: 60 s - measured against a 5 s default; it reads the badge chips on a fresh page and presses one.
// Run: node tests/round15402-a-locked-badge-says-it-is-unavailable.browser.cjs
// Round 15402 (w16): a locked badge was drawn as an ordinary button - its own name said "locked: Earned at your first
// play" while the element claimed to be available (no aria-disabled, not disabled) and pressing it did nothing and said
// nothing. A screen reader offered it as a button that works. It now says it is unavailable, and the unlocked ones are
// untouched.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const badges = () => p.evaluate(() => Array.from(document.querySelectorAll('.badge-chip')).map((e) => {
    const r = e.getBoundingClientRect();
    return {
      name: (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      disabled: e.getAttribute('aria-disabled'),
      vis: r.width > 0 && r.height > 0,
    };
  }).filter((b) => b.vis));

  const list = await badges();
  assert.ok(list.length > 0, 'the page draws at least one badge chip, found ' + list.length);

  const locked = list.filter((b) => /locked:/i.test(b.name));
  const open = list.filter((b) => !/locked:/i.test(b.name));
  assert.ok(locked.length > 0, 'at least one badge is locked on a fresh page, found ' + locked.length);

  for (const b of locked) {
    assert.equal(b.disabled, 'true', 'a badge whose own name says it is locked says it is unavailable too, got aria-disabled=' + b.disabled + ' on "' + b.name + '"');
  }
  for (const b of open) {
    assert.notEqual(b.disabled, 'true', 'and an unlocked badge is not marked unavailable, got aria-disabled=true on "' + b.name + '"');
  }

  const before = await p.evaluate(() => { const s = document.querySelector('#vpToast .vp-toast-text3391'); return s ? (s.innerText || '').trim() : ''; });
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.badge-chip')).find((e) => e.getBoundingClientRect().height > 0); if (b) b.click(); });
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => { const s = document.querySelector('#vpToast .vp-toast-text3391'); return s ? (s.innerText || '').trim() : ''; });
  assert.equal(after, before, 'pressing a locked badge still does nothing and says nothing, got "' + after + '"');

  console.log('PASS round15402: ' + locked.length + ' locked badge(s) say they are unavailable, ' + open.length + ' open one(s) do not, and the press is still quiet');
});
