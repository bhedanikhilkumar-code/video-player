// Round 9089: Copy matches must not copy from a playlist hidden by its own Find box.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Study', items: [{ id: 'studyitem01', title: 'Algebra lesson' }] },
      { name: 'Music', items: [{ id: 'musicitem01', title: 'Evening mix' }] },
      { name: 'Cooking', items: [{ id: 'cookitem001', title: 'Dal tadka' }] },
      { name: 'Travel', items: [{ id: 'travelitem1', title: 'Hill drive' }] },
    ]));
  });
  await boot();
  const library = p.locator('#library');
  if (await library.evaluate(el => el.classList.contains('sec-collapsed'))) await library.locator('.sec-toggle').click();
  await p.evaluate(() => {
    window.writes9089 = [];
    window.vpCopySafe = (text, finish) => { window.writes9089.push(text); finish(true); };
  });
  const find = p.locator('#plFilterIn');
  const copy = p.locator('#libCopyMatchBtn');
  const note = p.locator('#vpToast.show .vp-toast-text3391');
  const writes = () => p.evaluate(() => window.writes9089);
  await find.fill('music');
  await p.locator('#libSearch').fill('algebra');
  await p.waitForFunction(() => document.getElementById('plFilterMsg').textContent.includes('both the search and the find box'));
  await copy.click();
  assert.deepEqual(await writes(), [], 'copy did not include a video from the hidden playlist');
  assert.match(await note.textContent(), /hiding every match/);
  await note.evaluate(el => el.closest('#vpToast').click());
  await find.fill('');
  await copy.click();
  assert.deepEqual(await writes(), ['1. Algebra lesson - https://youtu.be/studyitem01']);
  console.log('PASS Copy matches respects Find a playlist');
}).catch(e => { console.error(e); process.exitCode = 1; });
