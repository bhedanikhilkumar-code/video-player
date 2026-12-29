// Round 15082 (w5): a search that hides every playlist says so, and offers the way back.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const mk = (pre, i) => ({ id: (pre + i + 'ffffffffff').slice(0, 11), title: pre + ' clip ' + i });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('Q', 1)], favs: [mk('F', 1)], later: [], hist: [], pls: [] }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([
        { name: 'Alpha', items: [mk('A', 1), mk('A', 2)] },
        { name: 'Bravo', items: [mk('B', 1)] },
        { name: 'Charlie', items: [mk('C', 1), mk('C', 2), mk('C', 3)] }
      ]));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const note = () => p.evaluate(() => {
    const l = document.getElementById('plList');
    const n = l && l.querySelector('.lib-empty-note5839');
    if (!n) return null;
    const sp = n.querySelector('span'), b = n.querySelector('button');
    const rb = b && b.getBoundingClientRect();
    return { sentence: sp ? sp.textContent.trim() : null, chip: b ? b.textContent.trim() : null, w: rb ? Math.round(rb.width) : 0, h: rb ? Math.round(rb.height) : 0, vis: b ? b.offsetParent !== null : false };
  });
  const visibleRows = () => p.evaluate(() => Array.from(document.querySelectorAll('#plList li')).filter((li) => !li.classList.contains('lib-empty-note5839') && li.style.display !== 'none' && !li.querySelector('.lib-empty')).length);
  await seed('en');
  assert.equal(await note(), null, 'with no search the card carries no such note');
  assert.equal(await visibleRows(), 3, 'and all three playlists are on screen');
  await p.fill('#libSearch', 'zzzznomatch'); await p.waitForTimeout(900);
  const n1 = await note();
  assert.ok(n1, 'a search that hides every playlist puts a sentence on the card');
  assert.equal(n1.sentence, 'No playlist matches this search.', 'and it names the search (' + JSON.stringify(n1.sentence) + ')');
  assert.equal(n1.chip, 'Clear the search', 'with the chip that clears it (' + JSON.stringify(n1.chip) + ')');
  assert.ok(n1.vis && n1.w > 20 && n1.h > 20, 'the chip has a real box on screen (' + n1.w + 'x' + n1.h + ')');
  assert.equal(await visibleRows(), 0, 'and no playlist row is left on screen');
  await p.evaluate(() => document.querySelector('#plList .lib-empty-note5839 button').click());
  await p.waitForTimeout(900);
  assert.equal(await visibleRows(), 3, 'pressing it brings the three playlists back');
  assert.equal(await note(), null, 'and the note steps out of the way');
  await seed('hi');
  await p.fill('#libSearch', 'zzzznomatch'); await p.waitForTimeout(900);
  const hi = await note();
  assert.equal(hi.sentence, 'इस खोज से कोई प्लेलिस्ट नहीं मिली.', 'Hindi says it (' + JSON.stringify(hi.sentence) + ')');
  assert.equal(hi.chip, 'खोज खाली करें', 'Hindi chip (' + JSON.stringify(hi.chip) + ')');
  await seed('gu');
  await p.fill('#libSearch', 'zzzznomatch'); await p.waitForTimeout(900);
  const gu = await note();
  assert.ok(/શોધ/.test(gu.sentence) && !/[A-Za-z]/.test(gu.sentence), 'Gujarati says it (' + JSON.stringify(gu.sentence) + ')');
  assert.ok(/શોધ/.test(gu.chip) && !/[A-Za-z]/.test(gu.chip), 'Gujarati chip (' + JSON.stringify(gu.chip) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS a search that hides every playlist says so and offers the way back');
});
