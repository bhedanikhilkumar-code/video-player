// Round 9479 (w2): the Top videos order was kept in a plain variable, so the choice a person made was back to
// watch time on the next load. Every other order in the app survives a reload - the queue's name and length
// sorts, the library's, Watch later's - and this one now does too.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const openStats = async () => {
    await p.evaluate(() => {
      const b = document.getElementById('statsPlaysBtn');
      let node = b;
      while (node) {
        if (node.tagName === 'DETAILS') node.open = true;
        if (node.tagName === 'SECTION' && node.classList.contains('sec-collapsed')) { const t = node.querySelector('.sec-toggle'); if (t) t.click(); }
        node = node.parentElement;
      }
    });
    await p.waitForTimeout(300);
  };
  const state = () => p.evaluate(() => {
    const b = document.getElementById('statsPlaysBtn');
    return b ? { pressed: b.getAttribute('aria-pressed'), text: b.textContent.trim() } : null;
  });

  await openStats();
  assert.equal((await state()).pressed, 'false', 'en: the order starts on watch time');

  await p.evaluate(() => document.getElementById('statsPlaysBtn').click());
  await p.waitForTimeout(250);
  const on = await state();
  assert.equal(on.pressed, 'true', 'en: the chip turns on (' + JSON.stringify(on) + ')');

  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openStats();
  const afterOn = await state();
  assert.equal(afterOn.pressed, 'true', 'en: the order by play count survives a reload (' + JSON.stringify(afterOn) + ')');

  await p.evaluate(() => document.getElementById('statsPlaysBtn').click());
  await p.waitForTimeout(250);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openStats();
  const afterOff = await state();
  assert.equal(afterOff.pressed, 'false', 'en: going back to watch time survives a reload too (' + JSON.stringify(afterOff) + ')');

  // The label still follows the language after the round trip.
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; s.statsSortPlays = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await openStats();
  const hi = await state();
  assert.equal(hi.pressed, 'true', 'hi: the stored order is read back');
  assert.ok(/[\u0900-\u097F]/.test(hi.text), 'hi: the label is in Hindi (' + hi.text + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Top videos order is remembered across a reload, the way every other order is');
}).catch((e) => { console.error(e); process.exitCode = 1; });
