// Run with: node tests/round9886-lane13-the-song-surfaces-bar-tells-a-screen-reader-its-value.browser.cjs
//
// Round 9886 (lane 13): the song surface's progress bar tells assistive technology what it is and where it is.
//
// The bar carries role="slider" so a screen reader offers it as one, and it carried no value at all: no aria-valuenow, no
// aria-valuemax, no spoken text. A slider with no value is a control that says it can be moved and cannot say to where.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1200);

  const read = () => p.evaluate(() => {
    const b = document.getElementById('lpAudioFsBar');
    return { role: b.getAttribute('role'), min: b.getAttribute('aria-valuemin'), max: b.getAttribute('aria-valuemax'), now: b.getAttribute('aria-valuenow'), text: b.getAttribute('aria-valuetext') };
  });

  const a = await read();
  assert.equal(a.role, 'slider', 'the bar says it is a slider');
  assert.equal(a.min, '0', 'with a floor');
  assert.equal(a.max, '2', 'and the length of the song as its top: ' + a.max);
  assert.match(a.now || '', /^\d+$/, 'and the position it is at: ' + a.now);
  assert.match(a.text || '', /^\d+:\d\d \/ \d+:\d\d$/, 'in a form a screen reader can say: ' + a.text);

  await p.waitForTimeout(900);
  const b = await read();
  assert.ok(Number(b.now) >= Number(a.now), 'the position moves with the song: ' + a.now + ' -> ' + b.now);

  assert.deepEqual(errors, []);
  console.log('PASS the song surface bar carries its value, its length and a spoken position, and they follow the song.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
