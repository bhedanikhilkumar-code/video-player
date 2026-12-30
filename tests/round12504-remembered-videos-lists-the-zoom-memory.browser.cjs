// Run with: node tests/round12504-remembered-videos-lists-the-zoom-memory.browser.cjs
//
// Round 12504 (lane 11, Settings). The Remembered videos card says: "Every video the app remembers something for - its speed,
// volume, rotation, picture look, A-B loop, intro or outro skips - in one list. Play one again, or forget it here." The
// per-video zoom memory (round 357) is a per-video memory like the four beside it, and it was in neither list: a video
// remembered only for its zoom never appeared, and "Forget everything" left it behind.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({}));
    localStorage.setItem('vp-zoommem.v1', JSON.stringify({ dQw4w9WgXcQ: 1.15 }));
    localStorage.setItem('vp-zoommem.v1.o', JSON.stringify(['dQw4w9WgXcQ']));
    localStorage.removeItem('vp-vmem.v1'); localStorage.removeItem('vp-abmem.v1');
    localStorage.removeItem('vp-rotmem.v1'); localStorage.removeItem('vp-picmem.v1');
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1000);

  const listed = await p.evaluate(() => {
    const ul = document.getElementById('vmemList280');
    const empty = document.getElementById('vmemEmptyTx280');
    return { rows: ul ? ul.querySelectorAll('li').length : -1, text: ul ? ul.innerText : '', emptyShown: empty ? !empty.hidden : null };
  });
  assert.ok(listed.rows >= 1, 'a video remembered only for its zoom is in the list: ' + JSON.stringify(listed));
  assert.ok(/Zoom memory|ज़ूम|ઝૂમ/.test(listed.text), 'and the row says what is remembered: ' + JSON.stringify(listed.text));

  const clear = p.locator('#vmemCard280 button').filter({ hasText: /Forget everything|सब भुला|બધું ભૂલી/i }).first();
  assert.ok(await clear.count(), 'the card offers Forget everything');
  await clear.evaluate((el) => el.click());
  await p.waitForTimeout(1200);

  const after = await p.evaluate(() => ({
    zoom: localStorage.getItem('vp-zoommem.v1'), order: localStorage.getItem('vp-zoommem.v1.o')
  }));
  assert.ok(!after.zoom || !/dQw4w9WgXcQ/.test(after.zoom), 'Forget everything clears the zoom memory: ' + JSON.stringify(after));
  assert.ok(!after.order || !/dQw4w9WgXcQ/.test(after.order), 'and its place in the order: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('round12504: the zoom memory is listed with the rest and Forget everything clears it');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
