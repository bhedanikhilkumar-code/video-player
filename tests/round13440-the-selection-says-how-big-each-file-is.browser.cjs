// GUARD-BUDGET: 40 s - two files loaded, one row read, and the same row measured at 320 px.
// Failing-first: on the tree before the change the rows carry no size at all, so the first assertion stops at
// "the first row does not say how big its file is".
// Round 13440 (w19), from main: the selected-files panel counted the files and (at the bottom) totalled them, and never said
// which file was the big one. A person choosing files on a phone could see "Total: 4.7 MB across 2 files" and still not
// know which row that was. Each row now carries its own file's size, in the page's own units, and the row still fits at
// 320 px where the long name already truncates.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => { window.vpConfirm = () => Promise.resolve(true); });
  await boot();
  const small = video();
  const big = { name: 'A very long clip name that goes on and on (1080p).mp4', mimeType: 'video/mp4',
                buffer: Buffer.concat([small.buffer, Buffer.alloc(3 * 1024 * 1024)]) };
  // The page's own rule for a size, so this asserts the panel speaks the page's language rather than a format of its own.
  const say = (n) => (n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB');

  await p.locator('#lpFile').setInputFiles([small, big]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(800);

  const rows = () => p.evaluate(() => [...document.querySelectorAll('#lpQueue li')].map(li => ({
    text: li.innerText.replace(/\s+/g, ' ').trim(),
    rowCW: li.querySelector('.row').clientWidth,
    rowSW: li.querySelector('.row').scrollWidth,
    nameSW: li.querySelector('.file-name') ? li.querySelector('.file-name').scrollWidth : null,
    nameCW: li.querySelector('.file-name') ? li.querySelector('.file-name').clientWidth : null,
  })));

  const at390 = await rows();
  assert.equal(at390.length, 2, 'both selected files are rows');
  assert.match(at390[0].text, new RegExp(say(small.buffer.length).replace('.', '\\.') + '\\b'),
    'the first row does not say how big its file is: ' + at390[0].text);
  assert.match(at390[1].text, new RegExp(say(big.buffer.length).replace('.', '\\.') + '\\b'),
    'the second row does not say how big its file is: ' + at390[1].text);
  assert.notEqual(say(small.buffer.length), say(big.buffer.length), 'the two files are different sizes, so the rows differ');

  // The narrow width is where a size beside a long name stops fitting: the row must not start scrolling sideways.
  await p.setViewportSize({ width: 320, height: 800 });
  await p.waitForTimeout(500);
  const at320 = await rows();
  for (const r of at320) {
    assert.equal(r.rowSW, r.rowCW, 'the row fits at 320 px instead of overflowing: ' + JSON.stringify(r));
  }
  const doc = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  assert.equal(doc.sw, doc.cw, 'the page does not scroll sideways at 320 px: ' + JSON.stringify(doc));
  assert.match(at320[1].text, new RegExp(say(big.buffer.length).replace('.', '\\.') + '\\b'),
    'the size is still there at 320 px: ' + at320[1].text);

  console.log('each selected file says how big it is, and the row still fits at 320 px');
});
