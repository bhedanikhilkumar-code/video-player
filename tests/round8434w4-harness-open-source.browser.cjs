// Round 8434 (worker 4): the harness opens a source, so a guard that walks the page can walk it with a video loaded.
//
// A page booted with no video open is not the whole page: worker 5's finder walk found 52 reachable controls the
// palette never named because 1074 rows sit off screen until a source is open. Opening one is three lines that 3032
// tests repeat by hand (setInputFiles on #lpFile with the owned fixture, then wait for readyState). This puts those
// lines in the harness once, as openSource(), so any walk can run before and after it and a source-less boot is not
// mistaken for the whole page.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  assert.equal(typeof openSource, 'function', 'the harness hands every test an openSource()');
  const off = () => p.evaluate(() => ({ off: [...document.querySelectorAll('button,input,select,textarea')].filter((c) => c.disabled).length, on: [...document.querySelectorAll('button,input,select,textarea')].filter((c) => !c.disabled).length }));
  const before = await off();
  const got = await openSource();
  assert.ok(got.ready >= 2, 'the source is playable once openSource resolves (readyState ' + got.ready + ')');
  assert.ok(got.dur > 0, 'and has a duration (' + got.dur + ')');
  await p.waitForTimeout(1500);
  const after = await off();
  // Measured on the commit this round landed on: 450 controls disabled with no source, 378 with one - 72 controls a walk
  // of the source-less page cannot see. The assertion is the direction, not the number, so a later card changes nothing.
  assert.ok(after.off < before.off, 'opening a source turns controls on, so a second walk sees more (disabled ' + before.off + ' -> ' + after.off + ')');
  console.log('  disabled controls ' + before.off + ' -> ' + after.off + ', enabled ' + before.on + ' -> ' + after.on);
  console.log('PASS round 8434: the harness opens a source with one call, the video is ready with a duration, and controls the source-less page leaves disabled turn on');
});
