// Round 15384 (w5): the Watch later chip counts what it saved.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const seed = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      const mk = (t, i) => ({ id: (t + i + 'cccccccccc').slice(0, 11), title: t + ' clip ' + i });
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('Alpha', 1), mk('Alpha', 2), mk('Beta', 1)], favs: [], later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const clk = (id) => p.evaluate((id) => { const e = document.getElementById(id); if (e) e.click(); }, id);
  const pick = async (n) => {
    const ids = await p.evaluate(() => Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.style.display !== 'none').map((li) => li.getAttribute('data-vid')));
    for (const id of ids.slice(0, n)) {
      await p.evaluate((id) => {
        const li = document.querySelector('#queueList li[data-vid="' + id + '"]');
        const b = li && li.querySelector('.q-pick-box');
        if (b && b.getAttribute('aria-pressed') !== 'true') b.click();
      }, id);
      await p.waitForTimeout(350);
    }
  };
  const toast = () => p.evaluate(() => (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || null);
  await seed('en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(1);
  await clk('qPickLaterBtn'); await p.waitForTimeout(900);
  const one = await toast();
  assert.ok(/^Saved 1 video to Watch later/.test(one), 'one picked says "Saved 1 video to Watch later." (' + JSON.stringify(one) + ')');
  assert.ok(/undo/.test(one), 'and keeps the Undo promise (' + JSON.stringify(one) + ')');
  await seed('en');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(2);
  await clk('qPickLaterBtn'); await p.waitForTimeout(900);
  const two = await toast();
  assert.ok(/^Saved 2 videos to Watch later/.test(two), 'two picked says the number (' + JSON.stringify(two) + ')');
  const later = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).later.length);
  assert.equal(later, 2, 'and two rows really landed in Watch later');
  await seed('hi');
  await clk('qPickBtn'); await p.waitForTimeout(400);
  await pick(2);
  await clk('qPickLaterBtn'); await p.waitForTimeout(900);
  const hi = await toast();
  assert.ok(/^2 \u0935\u0940\u0921\u093f\u092f\u094b \u092c\u093e\u0926 \u092e\u0947\u0902 \u0926\u0947\u0916\u0947\u0902/.test(hi), 'Hindi counts too (' + JSON.stringify(hi) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the Watch later chip counts what it saved');
});
