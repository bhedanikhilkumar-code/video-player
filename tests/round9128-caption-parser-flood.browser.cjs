// Round 9128: the caption parser finishes on an angle-bracket flood.
//
// round3204 pinned this property by lifting one line of index.html into a node child. The parser has since been
// rewritten - it strips a whitelist of tags with a bounded pattern instead of /<[^>]*>/, which was quadratic on a cue
// made of "<" - and the line it lifted no longer exists, so the test reported "hung or broke" when the real problem
// was a missing anchor. This asks the parser the page actually runs, through the handle it already exposes, and
// times the same flood.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForTimeout(600);

  const out = await p.evaluate(() => {
    const parse = window.__vpParseCaptions499;
    if (typeof parse !== 'function') return { why: 'no parser handle' };
    const normal = parse('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<i>Hi</i> there');
    const flood = 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n' + '<'.repeat(300000);
    const t0 = performance.now();
    let threw = null, cues = null;
    try { cues = parse(flood); } catch (e) { threw = String(e && e.message || e); }
    const ms = performance.now() - t0;
    return {
      normal: normal.map((c) => ({ text: c.text, start: c.start, end: c.end })),
      ms: Math.round(ms),
      threw: threw,
      floodCues: cues ? cues.length : null
    };
  });

  assert.ok(out.normal, 'the parser handle is on the page (' + JSON.stringify(out) + ')');
  assert.deepEqual(out.normal, [{ text: 'Hi there', start: 1, end: 2 }], 'a normal cue still parses, with its tags off (' + JSON.stringify(out.normal) + ')');
  assert.equal(out.threw, null, 'a cue of 300000 "<" characters does not throw (' + JSON.stringify(out.threw) + ')');
  assert.ok(out.ms < 1500, 'and it parses in well under a second and a half (' + out.ms + ' ms)');
  assert.deepEqual(errors, []);
  console.log('PASS the caption parser finishes on a 300000-character angle-bracket flood (' + out.ms + ' ms, ' + out.floodCues + ' cues)');
}).catch((e) => { console.error(e); process.exitCode = 1; });
