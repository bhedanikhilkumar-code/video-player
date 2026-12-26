// Round 9130: searching subtitles stays usable when the file carries a bracket flood.
//
// round3205 pinned the search parser by slicing it out of index.html, and its anchors moved, so it reports "hung or
// broke (status 1)" while the parser is fine. This drives the row instead: an own subtitle file with a normal cue and
// a cue of 300000 "<", then the search box the person types in. The search re-reads the file's cues on every
// keystroke, so a slow parser here is felt as typing that lags.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => window.__vpSubTick314(0, 100, 'abcdefghijk'));
  const normal = '1\r\n00:00:01,000 --> 00:00:03,000\r\n<i>Hi</i> there\r\n\r\n';
  const flood = '2\r\n00:00:04,000 --> 00:00:06,000\r\n' + '<'.repeat(300000) + '\r\n';
  await p.locator('#subFile314').setInputFiles({ name: 'flood.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(normal + flood) });
  await p.waitForFunction(() => { const el = document.getElementById('subMsg314'); return el && /flood\.srt/.test(el.textContent || ''); }, null, { timeout: 20000 });

  // The search row lives in the local player's control strip, which is only on screen once a local video is open, so
  // the box is driven the way its own listener is: the value and the input event a keystroke fires. That keeps the
  // measurement on the search's own work rather than on whether a panel happens to be unfolded.
  const typed = await p.evaluate(() => {
    const inp = document.getElementById('lpSubSearchQ');
    const msg = document.getElementById('lpSubSearchMsg');
    if (!inp || !msg) return { why: 'no search row' };
    const t0 = performance.now();
    inp.value = 'Hi'; inp.dispatchEvent(new Event('input', { bubbles: true }));
    return { ms: Math.round(performance.now() - t0), said: (msg.textContent || '').trim() };
  });
  const ms = typed.ms, said = typed.said;
  assert.ok(said, 'the search row answered (' + JSON.stringify(typed) + ')');
  assert.ok(/1 \/ 1 match|1 match/.test(said), 'the ordinary cue is still found (' + JSON.stringify(said) + ')');
  assert.ok(ms < 1500, 'and typing into the box is not held up by the flood (' + ms + ' ms)');
  assert.deepEqual(errors, []);
  console.log('PASS subtitle search over a bracketed flood file (' + JSON.stringify({ ms, said }) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
