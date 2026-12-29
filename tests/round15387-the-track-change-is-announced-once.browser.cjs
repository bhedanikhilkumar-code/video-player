// GUARD-BUDGET: 60 s - measured against a 5 s default; it presses the dock's Next chip and reads the live regions.
// Run: node tests/round15387-the-track-change-is-announced-once.browser.cjs
// Round 15387 (w16): one press, three announcements. Pressing the dock's Next chip changed three visible status regions
// at once - lpSessionMsg ("File 2 of 2: b.mp4. Media controls..."), lpNowName5512 ("Now playing: b.mp4") and
// dockNow15201 ("Playing: b.mp4") - so a screen reader said the same thing three times. One region keeps the
// announcement (the session line, which says the most) and the other two keep their text but stop announcing it.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  const regions = () => p.evaluate(() => ['lpSessionMsg', 'lpNowName5512', 'dockNow15201'].map((id) => {
    const e = document.getElementById(id);
    if (!e) return { id, text: '', live: 'missing', vis: false };
    const r = e.getBoundingClientRect();
    return { id, text: (e.innerText || '').trim().replace(/\s+/g, ' '), live: (e.getAttribute('aria-live') || e.getAttribute('role') || ''), vis: r.height > 0 };
  }));

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4'), mk('b.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const before = await regions();
  await p.evaluate(() => { const e = document.getElementById('miniNext'); if (e) { e.hidden = false; e.click(); } });
  await p.waitForTimeout(1200);
  const after = await regions();

  const changed = after.filter((r, i) => r.text && r.text !== before[i].text);
  const announcing = changed.filter((r) => !/off|none/i.test(r.live) && r.live !== '');
  assert.equal(announcing.length, 1, 'one press changes exactly one announcing region, changed: ' + JSON.stringify(announcing.map((r) => r.id)));

  const kept = announcing[0];
  assert.ok(/b\.mp4/.test(kept.text), 'and it names the file that started playing, got "' + kept.text + '"');
  assert.ok(/2 of 2/i.test(kept.text), 'and where it sits in the queue, got "' + kept.text + '"');

  for (const r of after) {
    assert.ok(r.text.length > 0, r.id + ' still shows its text, got an empty line');
  }
  const visible = after.filter((r) => r.vis).length;
  assert.ok(visible >= 2, 'the lines are still drawn on screen, got ' + visible + ' visible of ' + after.length);

  console.log('PASS round15387: one press, one announcement - ' + kept.id + ' says "' + kept.text.slice(0, 60) + '", the other lines keep their text and stop announcing');
});
