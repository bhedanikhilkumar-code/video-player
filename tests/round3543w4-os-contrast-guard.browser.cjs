/* Round 3543: a guard, not a fix. The app answers the operating system's "increase contrast"
   setting (2px borders, opaque surfaces) and nothing in the suite pinned that, so a stylesheet
   change could silently stop it answering the system preference at all. */
const fx = require('./vp-fixtures.cjs');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=oscon', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  const read = () => p.evaluate(() => {
    const chip = document.querySelector('.chip');
    const card = document.querySelector('.ctl-card') || document.querySelector('section');
    const st = (e) => e ? { bw: parseFloat(getComputedStyle(e).borderTopWidth), bg: getComputedStyle(e).backgroundColor } : null;
    return { mq: matchMedia('(prefers-contrast: more)').matches, chip: st(chip), card: st(card) };
  });
  const plain = await read();
  await p.emulateMedia({ contrast: 'more' });
  await p.waitForTimeout(400);
  const more = await read();
  console.log('MEASURED ' + JSON.stringify({ plain, more }));
  const opaque = (bg) => !!bg && !/rgba\([^)]*,\s*0?\.\d+\)/.test(bg) && bg !== 'rgba(0, 0, 0, 0)';
  const problems = [];
  if (plain.mq) problems.push('the system contrast preference was already on before it was asked for');
  if (!more.mq) problems.push('emulating the system contrast preference did not take effect in the page');
  if (more.chip && more.chip.bw < 2) problems.push('chip border is ' + more.chip.bw + 'px with the system contrast preference on');
  if (plain.chip && more.chip && plain.chip.bw >= 2) problems.push('chip border is already ' + plain.chip.bw + 'px without the preference, so this proves nothing');
  if (more.card && !opaque(more.card.bg)) problems.push('the card surface stays translucent with the system contrast preference on: ' + more.card.bg);
  if (problems.length) { problems.forEach((x) => console.log('FAIL ' + x)); process.exitCode = 1; return; }
  console.log('PASS 3543: the app answers the system increase-contrast preference with thicker borders and opaque surfaces');
});
