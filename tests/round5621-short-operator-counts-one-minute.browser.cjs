// Every short-video rule in the app treats one minute or less as a Short: Hide shorts drops
// clips up to 60 seconds, Drop Shorts and Skip Shorts do the same. is:short alone asked for
// strictly less than 60 seconds, so a 1:00 clip was a Short everywhere except in the search
// box that names Shorts. The operator now uses the same minute rule. Round 5621.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], hist: [],
      favs: [mk('aaaaaaaaaa1', 'One minute clip', 60), mk('bbbbbbbbb01', 'Half minute clip', 30), mk('cccccccccc1', 'Ten minute clip', 600)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const shown = () => p.evaluate(() => [...document.querySelectorAll('#favList > li')]
    .filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty'))
    .map(li => (li.querySelector('.lib-open span span') || {}).textContent));
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(400); };

  await type('is:short');
  assert.deepEqual(await shown(), ['One minute clip', 'Half minute clip'], 'is:short finds the one-minute clip too (' + (await shown()).join(' | ') + ')');
  if (process.env.VP_SHORT_SHOT) await p.locator('#favList').screenshot({ path: process.env.VP_SHORT_SHOT });

  await type('is:long');
  assert.deepEqual(await shown(), ['Ten minute clip'], 'is:long still finds only the ten-minute clip (' + (await shown()).join(' | ') + ')');

  await type('');
  assert.equal((await shown()).length, 3, 'clearing the box brings every favourite back');

  assert.deepEqual(errors, []);
  console.log('PASS is:short counts a one-minute clip as a Short, like every other rule');
});
