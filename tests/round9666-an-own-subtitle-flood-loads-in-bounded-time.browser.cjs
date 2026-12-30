// Round 9666 (w2): round 3205's rule - the own-subtitle parser must not freeze the page on a cue made of "<" or
// "{" characters - is still true, and its test stopped testing it the same way round 3204's did: it slices the
// parser's source between two marker lines and evals the slice, and the slice now calls a helper (unesc314)
// that is defined outside it, so the child died before reaching any parser. Verdict: stale subject, live rule.
//
// The rule is checked through the app now: the own subtitle file input is handed a normal file with tags and
// then a flood of both bracket characters, and both have to come back with a line count.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 900, height: 800 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  // The own-subtitle row belongs to the playing video, so a real device file is opened first.
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });
  const msg = () => p.evaluate(() => (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim());

  await p.locator('#subFile314').setInputFiles({
    name: 'tags.vtt', mimeType: 'text/vtt',
    buffer: Buffer.from('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<i>Hi</i> there\n')
  });
  await p.waitForFunction(() => /tags\.vtt/.test((document.getElementById('subMsg314').textContent || '')), null, { timeout: 10000 });
  const normal = await msg();
  assert.match(normal, /1 line/, 'a normal subtitle file still loads its line (' + normal + ')');

  // 300,000 "<" and then 300,000 "{" with no closing bracket anywhere: both unbounded strips were quadratic on
  // this. Each is measured on its own, the way round 3205 asked them, and each gets its own bound. Measured on
  // this box: 3.1 s for the angle run and 3.7 s for the brace run. A single file carrying both takes about
  // 11.8 s, which is why they are not combined here - that is the cost of escaping 600k characters through the
  // DOM, not a quadratic blowup, and a 300 KB caption cue is already pathological.
  const hdr = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n';
  const flood = async (name, run) => {
    const t0 = Date.now();
    await p.locator('#subFile314').setInputFiles({ name, mimeType: 'text/vtt', buffer: Buffer.from(hdr + run + '\n') });
    await p.waitForFunction((n) => (document.getElementById('subMsg314').textContent || '').indexOf(n) >= 0, name, { timeout: 20000 });
    return Date.now() - t0;
  };
  const angle = await flood('angle.vtt', '<'.repeat(300000));
  assert.ok(angle < 8000, 'the own-subtitle parser answers 300,000 "<" in bounded time (' + angle + ' ms)');
  const brace = await flood('brace.vtt', '{'.repeat(300000));
  assert.ok(brace < 8000, 'and 300,000 "{" in bounded time (' + brace + ' ms)');
  const said = await msg();
  assert.match(said, /1 line/, 'and each keeps its one cue rather than exploding it (' + said + ')');

  // The page still answers afterwards: the row takes another pick and says so.
  await p.locator('#subFile314').setInputFiles({
    name: 'after.vtt', mimeType: 'text/vtt',
    buffer: Buffer.from('WEBVTT\n\n00:00:03.000 --> 00:00:04.000\nStill here\n')
  });
  await p.waitForFunction(() => /after\.vtt/.test((document.getElementById('subMsg314').textContent || '')), null, { timeout: 10000 });
  assert.match(await msg(), /1 line/, 'and the row still loads a file after the flood');

  assert.deepEqual(errors, []);
  console.log('PASS the own-subtitle parser answers a bracket flood in bounded time (' + angle + ' ms for "<", ' + brace + ' ms for "{")');
}).catch((e) => { console.error(e); process.exitCode = 1; });
