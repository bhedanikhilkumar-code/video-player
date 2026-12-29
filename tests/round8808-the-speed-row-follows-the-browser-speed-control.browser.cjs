// Round 8808: the browser's own controls can change a video's speed - Firefox's player offers Speed in its built-in
// control bar - and that sets the element's rate directly, without going through any of the app's speed buttons. The
// app's speed row and its remembered speed were only updated by its own controls, so the row went on showing 1x while
// the file played at 2x, and the next file quietly went back to 1x, undoing the choice the person made.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0], files[1]]);
  await p.waitForTimeout(400);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(600);

  const before = await p.evaluate(() => document.querySelector('#lpVideo').playbackRate);
  assert.equal(before, 1, 'the file starts at 1x');

  // exactly what a browser's own speed control does: it sets the element's rate, and nothing else
  await p.evaluate(() => { document.querySelector('#lpVideo').playbackRate = 2; });
  await p.waitForTimeout(400);

  const shown = await p.evaluate(() => ({
    rate: document.querySelector('#lpVideo').playbackRate,
    chips: [].slice.call(document.querySelectorAll('#lpSpeeds .chip.active')).map((c) => (c.textContent || '').trim()),
  }));
  assert.equal(shown.rate, 2, 'the file is playing at 2x');
  assert.deepEqual(shown.chips, ['2x'], `the speed row shows the speed the file is actually playing at: ${JSON.stringify(shown.chips)}`);

  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForTimeout(1000);
  const next = await p.evaluate(() => ({
    rate: document.querySelector('#lpVideo').playbackRate,
    chips: [].slice.call(document.querySelectorAll('#lpSpeeds .chip.active')).map((c) => (c.textContent || '').trim()),
  }));
  assert.equal(next.rate, 2, 'the next file keeps the speed the person set');
  assert.deepEqual(next.chips, ['2x'], `and the row says so there too: ${JSON.stringify(next.chips)}`);

  assert.deepEqual(errors, []);
  console.log('PASS round 8808: a speed set from the browser\'s own control shows in the speed row and carries to the next file');
});
