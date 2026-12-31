// Round 16445 (w11): with A set and B not, the local loop line read "A 0:10 Set A, then set B at least 0.5 seconds
// later." - two sentences glued by a space, and it asked for the end that was already set. Measured on the base
// (app-3.d8e0cbfe90) with the thirty-second fixture: #lpLoopMsg was exactly that line after tapping Set A at 0:10.
// After the fix the line keeps the card's own "·" separator and asks only for B.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16445-the-loop-line-asks-for-the-end-that-is-missing.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');
const ASK_BOTH = 'Set A, then set B at least 0.5 seconds later.';
const ASK_B = 'Set B at least 0.5 seconds later.';

require('./round538-harness.cjs')(async ({ p }) => {
  const msg = () => p.evaluate(() => (document.getElementById('lpLoopMsg') || {}).textContent || '');
  const click = (id) => p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForTimeout(350);
  };
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
  await seek(10);
  await click('lpSetA');
  await p.waitForTimeout(350);
  const afterA = await msg();
  assert.equal(afterA, 'A 0:10 \u00b7 ' + ASK_B,
    'with A set and B not, the line carries A and asks only for B, joined the way the card joins its parts - got ' + JSON.stringify(afterA));
  await seek(20);
  await click('lpSetB');
  await p.waitForTimeout(400);
  const afterB = await msg();
  assert.match(afterB, /^A 0:10\s+\/ B 0:20 \u00b7 10s \u00b7 Loop active$/,
    'both ends set still reads as before: A, B, the length and the state - got ' + JSON.stringify(afterB));
  await click('lpLoopClear');
  await p.waitForTimeout(350);
  const cleared = await msg();
  assert.equal(cleared, ASK_BOTH,
    'with no ends set the line asks for both, as before - got ' + JSON.stringify(cleared));

  // the new sentence is translated in the same round, so a Hindi or Gujarati phone does not read English here
  // Round 16935 (w4): the raw page comes through the helper, as 9351 requires.
  const html = require('./page-source.cjs').raw(path.join(__dirname, '..'));
  const names = [...new Set([...html.matchAll(/app-[0-9]\.[0-9a-f]{10}\.js/g)].map((m) => m[0]))];
  const all = names.map((n) => fs.readFileSync(path.join(__dirname, '..', n), 'utf8')).join('\n');
  assert.ok(all.includes('"Set B at least 0.5 seconds later.": ["'), 'the new sentence has a translation row');
  assert.ok(/\u0915\u092e \u0938\u0947 \u0915\u092e 0\.5 \u0938\u0947\u0915\u0902\u0921 \u092c\u093e\u0926 B/.test(all), 'its Hindi row is there');
  assert.ok(/\u0a93\u0a9b\u0abe\u0aae\u0abe\u0a82 \u0a93\u0a9b\u0abe 0\.5 \u0ab8\u0ac7\u0a95\u0a82\u0aa1 \u0aac\u0abe\u0aa6 B/.test(all), 'its Gujarati row is there');
  console.log('round16445: the loop line asks for the end that is still missing');
});
