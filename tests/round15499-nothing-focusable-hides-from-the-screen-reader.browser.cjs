// GUARD-BUDGET: 60 s - measured against a 5 s default; it boots the page with a local file and walks the aria-hidden subtrees.
// Run: node tests/round15499-nothing-focusable-hides-from-the-screen-reader.browser.cjs
// Round 15499 (w16): the sleep pill carried aria-hidden="true" and held three drawn, focusable buttons - so a keyboard user
// could Tab into "Sleep timer ...", "+10 min" and the clear chip while a screen reader had no idea they were there.
// Nothing that is drawn and focusable now sits inside a subtree that is hidden from assistive tech.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const ghosts = () => p.evaluate(() => {
    const drawn = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const out = [];
    document.querySelectorAll('[aria-hidden="true"]').forEach((h) => {
      const live = Array.from(h.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')).filter(drawn);
      if (live.length) out.push({ host: h.id || h.className.toString().slice(0, 20), n: live.length, ids: live.slice(0, 4).map((e) => e.id || e.className.toString().slice(0, 12)) });
    });
    return out;
  });

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const before = await ghosts();
  assert.deepEqual(before, [], 'nothing drawn and focusable is hidden from assistive tech, got ' + JSON.stringify(before));

  // and the sleep pill's own controls are still reachable by a screen reader
  await p.evaluate(() => { const e = document.getElementById('miniSleepBtn304'); if (e) { e.hidden = false; e.click(); } });
  await p.waitForTimeout(900);
  const after = await ghosts();
  assert.deepEqual(after, [], 'and still nothing after the sleep timer is set, got ' + JSON.stringify(after));

  const pill = await p.evaluate(() => {
    const e = document.getElementById('sleepPill');
    if (!e) return { found: false };
    const r = e.getBoundingClientRect();
    return { found: true, ariaHidden: e.getAttribute('aria-hidden'), drawn: r.width > 0 && r.height > 0 };
  });
  assert.ok(pill.found && pill.drawn, 'the sleep pill is on screen once a timer is set, got ' + JSON.stringify(pill));

  console.log('PASS round15499: no drawn focusable control sits inside an aria-hidden subtree, and the sleep pill is on screen with aria-hidden=' + pill.ariaHidden);
});
