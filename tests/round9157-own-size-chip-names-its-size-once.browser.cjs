// Round 9157: the own subtitle size chip said its size twice to a screen reader.
//
// The app prefixes an accessible name with the chip's own visible words, and this chip also ended its
// own label with the size, so the name read "Own subtitle size: Medium - Set the size of your own
// subtitle line on the video. Medium". The chip's words already carry the size; the label is the
// sentence alone now.
//
// The pin drives all three sizes and counts the size's appearance in the accessible name, because the
// name is assembled at paint time from two strings and a test that reads the source would agree with
// whichever half it read.
// Mutation check: put the trailing size back and every assertion here counts two.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  const state = () => p.evaluate(() => {
    const b = document.getElementById('subSizeBtn329');
    const ov = document.getElementById('subOv314');
    return { words: b ? b.textContent : '', name: b ? (b.getAttribute('aria-label') || '') : '', size: ov ? getComputedStyle(ov).fontSize : '' };
  });
  const count = (hay, needle) => (hay.match(new RegExp(needle, 'gi')) || []).length;

  const seen = [];
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => document.getElementById('subSizeBtn329').click());
    await p.waitForTimeout(300);
    const st = await state();
    const size = /: (Small|Medium|Large)/.exec(st.words);
    assert.ok(size, 'the chip says which size it is on: ' + JSON.stringify(st.words));
    seen.push(size[1]);
    assert.equal(count(st.name, size[1]), 1, 'the accessible name says "' + size[1] + '" once: ' + JSON.stringify(st.name));
    assert.ok(st.size, 'and the line has a size: ' + JSON.stringify(st.size));
  }
  assert.deepEqual(seen.slice().sort(), ['Large', 'Medium', 'Small'], 'all three sizes were driven: ' + JSON.stringify(seen));

  assert.deepEqual(errors, []);
  console.log('PASS the own subtitle size chip names its size once in the accessible name, through all three sizes');
}).catch((e) => { console.error(e); process.exitCode = 1; });
