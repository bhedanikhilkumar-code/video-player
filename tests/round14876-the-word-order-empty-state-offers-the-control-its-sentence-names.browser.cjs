// Round 14876 (w5): the word-order card's empty state pointed at a control that was not on screen.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, errors }) => {
  const boot = async (lang) => {
    await p.evaluate((l) => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, lowFxHinted: true, dsHinted: true, battHinted: true, langPick360: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], pls: [] }));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
  };
  const state = () => p.evaluate(() => {
    const line = document.getElementById('woLine263');
    const chip = document.getElementById('woPick263');
    const r = chip && chip.getBoundingClientRect();
    return { line: line ? line.textContent.trim() : null, chip: chip ? { t: chip.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), vis: chip.offsetParent !== null, hidden: chip.hidden } : null };
  });
  await boot('en');
  const en = await state();
  assert.ok(/^No eligible lines/.test(en.line), 'the empty state is on screen (' + JSON.stringify(en.line) + ')');
  assert.ok(en.chip, 'the card offers a control in that state');
  assert.equal(en.chip.hidden, false, 'and it is not hidden');
  assert.ok(en.chip.w > 20 && en.chip.h > 20, 'with a real box on screen (' + en.chip.w + 'x' + en.chip.h + ')');
  assert.ok(en.chip.vis, 'and visible');
  assert.equal(en.chip.t, 'Choose subtitle file', 'named in English (' + JSON.stringify(en.chip.t) + ')');
  const opened = await p.evaluate(async () => {
    const input = document.getElementById('lpSubFile');
    let hit = 0;
    input.addEventListener('click', () => { hit++; }, { once: true });
    document.getElementById('woPick263').click();
    await new Promise((r) => setTimeout(r, 300));
    return hit;
  });
  assert.ok(opened > 0, 'pressing it opens the subtitle file picker');
  await boot('hi');
  const hi = await state();
  assert.ok(/^योग्य पंक्ति नहीं/.test(hi.line), 'Hindi says the same (' + JSON.stringify(hi.line) + ')');
  assert.equal(hi.chip.t, 'सबटाइटल फ़ाइल चुनें', 'Hindi names the chip (' + JSON.stringify(hi.chip.t) + ')');
  assert.ok(hi.chip.vis && hi.chip.w > 20, 'visible in Hindi too');
  await boot('gu');
  const gu = await state();
  assert.ok(/^યોગ્ય પંક્તિ નથી/.test(gu.line), 'Gujarati says the same (' + JSON.stringify(gu.line) + ')');
  assert.equal(gu.chip.t, 'સબટાઇટલ ફાઇલ પસંદ કરો', 'Gujarati names the chip (' + JSON.stringify(gu.chip.t) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the word-order empty state offers the control its sentence names');
});
