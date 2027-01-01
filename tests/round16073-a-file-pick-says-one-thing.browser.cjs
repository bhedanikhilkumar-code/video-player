// GUARD-BUDGET: 75 s - it boots the page, watches every live region through one file pick, then reads the two lines that answer it.
// Run: node tests/round16073-a-file-pick-says-one-thing.browser.cjs
// Round 16073 (w16): one file pick repainted seventy-eight live regions - every card's default hint ("Load a YouTube video first",
// "Ready to scan original file headers", "Battery: 100%") - so a screen reader heard a wall of text and the pick's own two
// lines were lost in it. A pick now announces the pick, not every card that reset.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  await boot();
  await p.waitForTimeout(1200);

  // record every text a live region announces, as it happens - a region that is off while it is painted says nothing
  await p.evaluate(() => {
    window.__heard = [];
    window.__moW = new MutationObserver((ms) => {
      ms.forEach((m) => {
        const host = (m.target.nodeType === 3 ? m.target.parentElement : m.target);
        if (!host) return;
        const root = host.closest('[aria-live],[role="status"],[role="alert"]');
        if (!root) return;
        const live = (root.getAttribute('aria-live') || '').toLowerCase();
        const role = (root.getAttribute('role') || '').toLowerCase();
        const liveish = live === 'polite' || live === 'assertive' || ((role === 'status' || role === 'alert') && live !== 'off');
        if (!liveish) return;
        const r = root.getBoundingClientRect();
        if (!(r.width > 0 && r.height > 0)) return;
        const t = (root.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60);
        if (t) window.__heard.push({ id: root.id || '', t });
      });
    });
    Array.from(document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')).forEach((e) => window.__moW.observe(e, { childList: true, subtree: true, characterData: true }));
  });

  await p.locator('#lpFile').setInputFiles([mk('a.mp4'), mk('b.mp4'), mk('c.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(1600);

  const heard = await p.evaluate(() => window.__heard);
  const distinct = Array.from(new Set(heard.map((h) => h.id + ' :: ' + h.t)));
  assert.ok(distinct.length <= 3, 'one file pick announces a handful of lines, not every card that reset - heard ' + distinct.length + ': ' + JSON.stringify(distinct.slice(0, 8)));

  // and the pick's own lines are among them, with the file's name
  const said = distinct.join(' | ');
  assert.match(said, /a\.mp4/, 'the pick says which file it took, got ' + JSON.stringify(said.slice(0, 240)));
  assert.match(said, /File 1 of 3|3 files chosen/, 'and how many it took, got ' + JSON.stringify(said.slice(0, 240)));

  // and the quiet window is not a permanent mute: a later action still says what it did
  await p.evaluate(() => { window.__heard = []; });
  await p.evaluate(() => { const b = document.querySelectorAll('#lpQueue li button[data-file-index]')[1]; if (b) b.focus(); });
  await p.keyboard.press('Delete');
  await p.waitForTimeout(1200);
  const later = await p.evaluate(() => window.__heard.map((h) => h.t));
  assert.ok(later.some((t) => /Removed .* from the selection/.test(t)), 'a removal after the pick still announces itself, heard ' + JSON.stringify(later.slice(0, 6)));

  console.log('PASS round16073: one file pick announces ' + distinct.length + ' line(s), they name the file and the count, and later actions still speak');
});
