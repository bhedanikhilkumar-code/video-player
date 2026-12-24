// Run with: node tests/round12506-remembered-videos-covers-the-lyric-timing.browser.cjs
//
// Round 12506 (lane 11, Settings). The Remembered videos card says "Every video the app remembers something for ... in one
// list. Play one again, or forget it here." The tap-to-sync lyric times are a per-video memory like the rest and were in
// neither the list nor the clear, so a video whose only memory was its lyric timing never appeared and could not be
// forgotten from here. They now go through the lyrics module's own forget path, which reads the store's answer back, and the
// Undo restores them through its restore path.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({}));
    localStorage.setItem('vp-lyr-sync.v1', JSON.stringify({ dQw4w9WgXcQ: [0, 5] }));
    ['vp-vmem.v1', 'vp-abmem.v1', 'vp-rotmem.v1', 'vp-picmem.v1', 'vp-zoommem.v1'].forEach((k) => localStorage.removeItem(k));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1000);

  const listed = await p.evaluate(() => {
    const ul = document.getElementById('vmemList280');
    return { rows: ul ? ul.querySelectorAll('li').length : -1, text: ul ? ul.innerText : '' };
  });
  assert.ok(listed.rows >= 1, 'a video remembered only for its lyric timing is in the list: ' + JSON.stringify(listed));
  assert.ok(/Lyrics sync|लिरिक्स|લિરિક્સ/.test(listed.text), 'and the row names it: ' + JSON.stringify(listed.text));

  const clear = p.locator('#vmemCard280 button').filter({ hasText: /Forget everything|सब भुला|બધું ભૂલી/i }).first();
  assert.ok(await clear.count(), 'the card offers Forget everything');
  await clear.evaluate((el) => el.click());
  await p.waitForTimeout(1200);

  const gone = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1'));
  assert.ok(!gone || !/dQw4w9WgXcQ/.test(gone), 'Forget everything clears the lyric timing through its own path: ' + gone);

  const undo = p.locator('#vpToast .vp-undo').first();
  assert.ok(await undo.count(), 'the note carries its Undo');
  await undo.evaluate((el) => el.click());
  await p.waitForTimeout(1500);

  const back = await p.evaluate(() => localStorage.getItem('vp-lyr-sync.v1'));
  assert.ok(back && /dQw4w9WgXcQ/.test(back), 'and the Undo puts the lyric timing back: ' + back);

  assert.deepEqual(errors, []);
  console.log('round12506: the lyric timing is listed with the rest, cleared through its own path and restored by the Undo');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
