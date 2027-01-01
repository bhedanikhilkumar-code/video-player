// Round 17117 (w11): "Pause at moments" turned itself on for a file opened from this device and answered "The video will
// pause at each saved moment." - a pause that file can never reach: its own neighbour "Save this moment" refuses with "This
// needs a saved video, not a file opened from this device.", the shift and clear chips are disabled because the file has no
// moments, and the pause loop skips every tick while there is no saved video. It refuses in the same words now.
// GUARD-BUDGET: 120 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round17117-pause-at-moments-needs-a-saved-video.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const CLIP = path.resolve(__dirname, 'fixtures/w30-two-seconds.webm');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const b = document.querySelector('#lp360 .lp360-pick[data-lg="en"]'); if (b && b.getClientRects().length) b.click(); });
  await p.waitForTimeout(400);
  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.locator('#lpPickBtn').click()]);
  await chooser.setFiles(CLIP);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !!v && isFinite(v.duration) && v.duration > 0; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  const before = await p.evaluate(() => ({
    pressed: (document.getElementById('markPauseBtn') || {}).getAttribute ? document.getElementById('markPauseBtn').getAttribute('aria-pressed') : null,
    stored: localStorage.getItem('vp-pausemarks.v1'),
  }));
  assert.equal(before.pressed, 'false', 'pause at moments starts off - got ' + JSON.stringify(before));
  const hit = await p.evaluate(() => {
    const b = document.getElementById('markPauseBtn');
    if (!b) return 'missing';
    if (b.disabled) return 'disabled';
    b.click(); return 'clicked';
  });
  assert.equal(hit, 'clicked', 'the chip answers a press on a local file - got ' + JSON.stringify(hit));
  await p.waitForFunction(() => ((document.getElementById('vpToast') || {}).textContent || '').trim().length > 0, null, { timeout: 8000 });
  const after = await p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    pressed: document.getElementById('markPauseBtn').getAttribute('aria-pressed'),
    label: (document.getElementById('markPauseBtn') || {}).textContent || '',
    stored: localStorage.getItem('vp-pausemarks.v1'),
  }));
  assert.match(after.toast, /This needs a saved video, not a file opened from this device/, 'the chip names the real reason - got ' + JSON.stringify(after.toast));
  assert.ok(!/will pause at each saved moment/.test(after.toast), 'and does not promise a pause this file cannot reach - got ' + JSON.stringify(after.toast));
  assert.equal(after.pressed, 'false', 'the setting is left alone - got ' + JSON.stringify(after));
  assert.ok(!/on/.test(after.label), 'and the chip still reads off - got ' + JSON.stringify(after.label));
  assert.notEqual(after.stored, '1', 'and nothing is stored as on - got ' + JSON.stringify(after.stored));
  assert.deepEqual(errors, []);
  console.log('round17117: pause at moments needs a saved video');
});
