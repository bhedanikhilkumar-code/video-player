// Round 16471 (w11): "Double the loop" near the end of the file grows the loop by a fraction and then stops growing, and
// that last press did nothing and said nothing while the chip stayed live. Measured on the base (app-3.e65458b07f) with the
// thirty-second fixture: from 0:00.5-0:29.9 the first Double made 0:00.25-0:29.95, the next 0:00.15-0:29.95, and the press
// after that changed nothing at all and raised no toast. Halve has said "The loop is already as small as it can get." at
// its own limit since 7577, so the silence here is the odd one out.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16471-the-double-chip-says-when-the-loop-is-at-the-end.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const SAYS = 'The loop already runs to the end of the video.';

require('./round538-harness.cjs')(async ({ p }) => {
  const msg = () => p.evaluate(() => (document.getElementById('lpLoopMsg') || {}).textContent || '');
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').trim());
  const click = (id) => p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
  const double = () => p.evaluate(() => {
    const c = document.querySelector('#lpLoopSizeRow7562 .chip[data-size="double"]');
    if (!c) return 'missing';
    c.click();
    return c.disabled ? 'disabled' : 'live';
  });
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForTimeout(300);
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
  await seek(0.5);
  await click('lpSetA');
  await p.waitForTimeout(250);
  await seek(29.9);
  await click('lpSetB');
  await p.waitForTimeout(350);
  const start = await msg();
  assert.match(start, /Loop active/, 'premise: a loop is set on the file - ' + JSON.stringify(start));

  let before = start;
  let stoppedAt = null;
  for (let i = 0; i < 12; i++) {
    const state = await double();
    assert.notEqual(state, 'missing', 'the card still offers the Double chip');
    await p.waitForTimeout(300);
    const after = await msg();
    if (after === before) { stoppedAt = { tap: i + 1, line: after, toast: await toast() }; break; }
    before = after;
  }
  assert.ok(stoppedAt, 'Double stops growing the loop once the loop fills the file - the line never settled in twelve presses: '
    + JSON.stringify(before));
  assert.match(stoppedAt.line, /Loop active/, 'the loop is still the loop it was: ' + JSON.stringify(stoppedAt.line));
  assert.equal(stoppedAt.toast, SAYS,
    'the press that cannot grow the loop says why, the way Halve says why it cannot shrink one - got '
    + JSON.stringify(stoppedAt.toast) + ' on tap ' + stoppedAt.tap);

  // Round 16935 (w4): the raw page comes through the helper, as 9351 requires.
  const html = require('./page-source.cjs').raw(path.join(__dirname, '..'));
  const names = [...new Set([...html.matchAll(/app-[0-9]\.[0-9a-f]{10}\.js/g)].map((m) => m[0]))];
  const all = names.map((n) => fs.readFileSync(path.join(__dirname, '..', n), 'utf8')).join('\n');
  assert.ok(all.includes('"' + SAYS + '": ["'), 'the sentence has a translation row');
  assert.ok(all.includes('\u0932\u0942\u092a \u092a\u0939\u0932\u0947 \u0938\u0947 \u0935\u0940\u0921\u093f\u092f\u094b'), 'its Hindi row is there');
  assert.ok(all.includes('\u0ab2\u0ac2\u0aaa \u0aaa\u0ab9\u0ac7\u0ab2\u0ac7\u0aa5\u0ac0'), 'its Gujarati row is there');
  console.log('round16471: the Double chip says when the loop already runs to the end of the video');
});
