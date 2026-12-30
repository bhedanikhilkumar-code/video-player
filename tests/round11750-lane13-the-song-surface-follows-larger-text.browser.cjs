// Run with: node tests/round11750-lane13-the-song-surface-follows-larger-text.browser.cjs
//
// Round 11750 (lane 13): the song surface grows with the Larger text setting, like the rest of the page.
//
// The surface was written after that setting and ignored it: every size in it is a clamp on the viewport. Measured with
// the page's own Larger text control: the song name stayed 17.28px and the state 11.52px while the page's other text grew.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(800);

  const size = () => p.evaluate(() => ({
    big: document.documentElement.classList.contains('big-text'),
    name: parseFloat(getComputedStyle(document.getElementById('lpAudioFsName')).fontSize),
    state: parseFloat(getComputedStyle(document.getElementById('lpAudioFsState')).fontSize)
  }));

  const before = await size();
  assert.equal(before.big, false, 'Larger text starts off');

  await p.evaluate(() => document.getElementById('a11yBigT').click());
  await p.waitForTimeout(900);
  const after = await size();
  assert.equal(after.big, true, 'the page is on Larger text');
  assert.ok(after.name > before.name, 'the song name grew with it: ' + before.name + ' -> ' + after.name);
  assert.ok(after.state > before.state, 'and so did the state line: ' + before.state + ' -> ' + after.state);

  assert.deepEqual(errors, []);
  console.log('PASS the song surface follows the Larger text setting like the rest of the page.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
