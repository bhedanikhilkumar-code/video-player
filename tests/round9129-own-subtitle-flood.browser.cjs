// Round 9129: an own-subtitle file made of bracket floods loads without holding the tab.
//
// round3205 pinned this property by slicing two functions out of index.html; both anchors have moved, so it reports
// "hung or broke (status 1)" while the parsers are fine. This drives the path a person drives - pick a .srt in the
// own-subtitle row - with a normal cue plus a flood, and times it from the pick to the row saying what it read.
//
// Measured on the unpatched page before the fix: a cue of 300000 "<" took 3057 ms and a cue of 300000 "{" took
// 3147 ms, because the shape counter stripped tags with an unbounded /<[^>]*>/ and /\{[^}]*\}/ - quadratic past
// 50k characters (10k 230 ms, 50k 209 ms, 150k 958 ms, 300k 3057 ms). Bounding the scan the way the parser's own
// strip is bounded brings those to 926 ms and 745 ms.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    if (typeof window.__vpSubTick314 !== 'function') throw new Error('subtitle overlay missing');
    window.__vpSubTick314(0, 100, 'abcdefghijk');
  });

  const normal = '1\r\n00:00:01,000 --> 00:00:03,000\r\n<i>Hi</i> there\r\n\r\n';
  const load = async (name, srt) => {
    const t0 = Date.now();
    await p.locator('#subFile314').setInputFiles({ name, mimeType: 'application/x-subrip', buffer: Buffer.from(srt) });
    await p.waitForFunction((n) => {
      const el = document.getElementById('subMsg314');
      return el && (el.textContent || '').indexOf(n) >= 0;
    }, name, { timeout: 20000, polling: 20 });
    return Date.now() - t0;
  };

  const angleMs = await load('angle.srt', normal + '2\r\n00:00:04,000 --> 00:00:06,000\r\n' + '<'.repeat(300000) + '\r\n');
  assert.ok(angleMs < 1500, 'a cue of 300000 "<" does not hold the tab (' + angleMs + ' ms)');
  const braceMs = await load('brace.srt', normal + '2\r\n00:00:04,000 --> 00:00:06,000\r\n' + '{'.repeat(300000) + '\r\n');
  assert.ok(braceMs < 1500, 'and a cue of 300000 "{" does not hold it either (' + braceMs + ' ms)');

  const line = await p.evaluate(() => { window.__vpSubTick314(1.5, 100, 'abcdefghijk'); return document.getElementById('subOv314').textContent; });
  assert.equal(line, 'Hi there', 'and the ordinary cue still draws, with its tags off (' + JSON.stringify(line) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS an own subtitle file of bracket floods loads without holding the tab (' + JSON.stringify({ angleMs, braceMs, line }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
