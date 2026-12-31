// Round 17040 (w11): a line with no two times in it was returned on and never counted, so a four-line typed batch that landed
// one range said "Added 1 range to the batch. 2 skipped (outside the file, too long, or batch full)." - three lines had gone
// and the sentence accounted for two. The chapter paste box was fixed for this in 6082; the typed clip batch counts them now.
// GUARD-BUDGET: 120 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round17040-the-clip-batch-counts-every-line.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const SHORT = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const b = document.querySelector('#lp360 .lp360-pick[data-lg="en"]'); if (b && b.getClientRects().length) b.click(); });
  await p.waitForTimeout(400);
  await p.setInputFiles('#lpFile', [SHORT]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => { const d = document.getElementById('clipCut277'); if (d) d.open = true; });
  await p.waitForTimeout(400);
  // Round 17094 (w11): the read came after a fixed 900 ms sleep, so a loaded box could read the card's line before the
  // app had rewritten it and call a working box broken. Each press now waits for the line to become something new than
  // it was before the press, on the card's own status element, with an 8 s ceiling.
  const line = () => p.evaluate(() => ((document.getElementById('clipState277') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const paste = async (txt) => {
    const was = await line();
    const hit = await p.evaluate((txt) => {
      const box = document.getElementById('clipTypedTa586');
      if (!box) return 'no box';
      box.value = txt;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      const go = document.getElementById('clipTypedAdd586');
      if (!go) return 'no button';
      go.click();
      return 'clicked';
    }, txt);
    await p.waitForFunction((was) => { const now = ((document.getElementById('clipState277') || {}).textContent || '').replace(/\s+/g, ' ').trim(); return now.length > 0 && now !== was; }, was, { timeout: 8000 });
    const read = await p.evaluate(() => ({
      state: ((document.getElementById('clipState277') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      batch: document.querySelectorAll('#clipBatchList585 li').length,
    }));
    return { hit, ...read };
  };

  // 1. Four lines, one usable: every dropped line is accounted for, and the one without two times is named.
  const mixed = await paste('0:10 - 0:20\nnot a range\n0:30 - 0:25\n0:22 - 0:21');
  assert.equal(mixed.hit, 'clicked', 'the box and its button are there - got ' + JSON.stringify(mixed));
  assert.match(mixed.state, /Added 1 range to the batch\./, 'the usable line lands - got ' + JSON.stringify(mixed.state));
  assert.match(mixed.state, /1 line has no two times in it\./, 'the line with no times is counted and named - got ' + JSON.stringify(mixed.state));
  assert.match(mixed.state, /2 skipped/, 'and the two unusable ranges keep their own clause - got ' + JSON.stringify(mixed.state));
  assert.equal(mixed.batch, 1, 'one range is in the batch - got ' + JSON.stringify(mixed));

  // 2. Only lines without two times: the sentence that asks for the right shape is still the one that comes.
  const none = await paste('hello there\njust words');
  assert.match(none.state, /No usable ranges in the list\./, 'nothing usable is said plainly - got ' + JSON.stringify(none.state));
  assert.equal(none.batch, 1, 'and the batch is unchanged - got ' + JSON.stringify(none));

  // 3. Two usable lines: the plural sentence is the one that comes, with no phantom count.
  const two = await paste('0:01 - 0:02\n0:03 - 0:04');
  assert.match(two.state, /Added 2 ranges to the batch\./, 'two ranges are added - got ' + JSON.stringify(two.state));
  assert.ok(!/no two times/.test(two.state), 'and nothing claims a line had no times - got ' + JSON.stringify(two.state));
  assert.equal(two.batch, 3, 'the batch holds all three - got ' + JSON.stringify(two));
  assert.deepEqual(errors, []);
  console.log('round17040: the clip batch counts every line it could not read');
});
