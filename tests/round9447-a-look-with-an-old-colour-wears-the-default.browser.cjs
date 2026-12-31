// Round 9447: a saved look whose colour this build no longer has wears the default colour, not nothing.
//
// A look stores the accent name it was saved with, and the loader only checks that the name is a short lowercase
// word - so a look from an older build, or one carried in a hand-edited backup, can name a colour that is not in the
// app any more. Wearing it set that name as the accent: no dot was marked in the colour row, and the page quietly
// showed its default tint, so the row and the page disagreed about what was on.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(1500);

  const seed = (accent) => p.evaluate((a) => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.theme = 'light';
    prefs.accent = 'default';
    prefs.looks301 = [{ name: 'Old look', theme: 'dark', accent: a, accentCustom: '#3a8a77', palette534: '' }];
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  }, accent);

  const reload = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(900);
  };

  const wear = () => p.evaluate(() => {
    const chip = Array.from(document.querySelectorAll('.chip')).find((x) => (x.textContent || '').trim() === 'Old look');
    if (!chip) return 'no chip';
    chip.click();
    return 'clicked';
  });

  const state = () => p.evaluate(() => ({
    theme: document.documentElement.getAttribute('data-theme'),
    accent: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').accent,
    marked: Array.from(document.querySelectorAll('#accentRow .active')).map((e) => e.dataset.value)
  }));

  // A colour this build no longer has.
  await seed('teal');
  await reload();
  assert.equal(await wear(), 'clicked', 'the saved look is on the card');
  await p.waitForTimeout(600);
  const old = await state();
  assert.equal(old.accent, 'default', 'an unknown colour wears as the default: ' + JSON.stringify(old));
  assert.deepEqual(old.marked, ['default'], 'and the colour row marks the colour the page is showing: ' + JSON.stringify(old));
  assert.equal(old.theme, 'dark', 'the look still wears its theme: ' + JSON.stringify(old));

  // A colour this build does have still wears exactly.
  await seed('purple');
  await reload();
  await wear();
  await p.waitForTimeout(600);
  const good = await state();
  assert.equal(good.accent, 'purple', 'a real colour still wears: ' + JSON.stringify(good));
  assert.deepEqual(good.marked, ['purple'], 'and its dot is the one marked: ' + JSON.stringify(good));

  console.log('Round 9447: an old look\'s unknown colour wears the default (' + JSON.stringify(old) + '), a real one still wears (' + JSON.stringify(good) + ')');
  process.exit(0);
});
