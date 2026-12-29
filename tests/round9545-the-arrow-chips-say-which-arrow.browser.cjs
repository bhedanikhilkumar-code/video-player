// Round 9545 (w2): the practice pad's two volume answers keep a name a screen reader can read.
//
// Round 9543 put the person's key on the practice chips. Six of the eight are letters, but the volume answers are
// drawn as arrows, so their accessible name became a bare glyph - "↑" where it had been "ArrowUp". The glyph stays on
// the chip, and the name says which arrow it is, in the page's language.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => {
    document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); });
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
  });
  await p.waitForTimeout(800);

  const chips = () => p.evaluate(() => [].map.call(document.querySelectorAll('#practiceChoices .chip'), (b) => ({ text: (b.textContent || '').trim(), aria: b.getAttribute('aria-label') })));
  const answer = async (i) => {
    await p.evaluate((n) => { const c = document.querySelectorAll('#practiceChoices .chip')[n]; if (c) c.click(); }, i);
    await p.waitForTimeout(150);
    await p.evaluate(() => document.getElementById('practiceNext').click());
    await p.waitForTimeout(250);
  };

  // Walk to the volume question (7 of 8), always taking the first chip, which is the current question's answer.
  for (let i = 0; i < 6; i++) await answer(0);
  const at = await chips();
  const arrow = at.filter((c) => c.text === '↑' || c.text === '↓');
  assert.ok(arrow.length >= 1, 'the volume answer is drawn as an arrow: ' + JSON.stringify(at));
  arrow.forEach((c) => {
    assert.ok(/^Arrow (up|down)$/.test(c.aria || ''), 'the arrow keeps a readable name, not the glyph ("' + c.aria + '")');
  });

  // The same name in Hindi, because the attribute is read aloud in the page's language.
  await p.evaluate(() => window.__vpSetLangOnce('hi'));
  await p.waitForFunction(() => document.documentElement.lang === 'hi', null, { timeout: 15000 });
  await p.waitForTimeout(800);
  const hi = (await chips()).filter((c) => c.text === '↑' || c.text === '↓');
  assert.ok(hi.length >= 1, 'the arrow chip is still there in Hindi');
  hi.forEach((c) => assert.ok(/[\u0900-\u097F]/.test(c.aria || ''), 'the Hindi page names the arrow in Hindi ("' + c.aria + '")'));

  assert.deepEqual(errors, []);
  console.log('PASS the arrow chips keep a readable name, in the page\'s language');
}).catch((e) => { console.error(e); process.exitCode = 1; });
