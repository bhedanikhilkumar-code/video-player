// Round 9349: "Simple mode (in Settings) hides the advanced cards and keeps only the everyday controls - one tap brings
// everything back, and your choice is remembered."
//
// Read the way a person meets it: the Settings switch, the cards that disappear, the banner that says what happened and
// offers "Show everything", and a reload to prove the choice was remembered.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  // Collapsed sections keep their cards out of the layout anyway, so the question is the card's own computed display -
  // which is what Simple mode's rule changes.
  const shown = (id) => p.evaluate((id) => {
    const el = document.getElementById(id);
    return el ? getComputedStyle(el).display !== 'none' : null;
  }, id);
  const advanced = ['study261', 'dl', 'lp', 'musicBar', 'ctl-marks', 'ctl-notes'];
  const everyday = ['link', 'player', 'help'];

  for (const id of advanced) assert.equal(await shown(id), true, id + ' is on the page before Simple mode');
  for (const id of everyday) assert.equal(await shown(id), true, id + ' is on the page before Simple mode');

  await p.evaluate(() => { const c = document.getElementById('simpleModeChk'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(700);

  for (const id of advanced) assert.equal(await shown(id), false, id + ' is hidden by Simple mode');
  for (const id of everyday) assert.equal(await shown(id), true, id + ' stays, being an everyday control');

  const banner = await p.evaluate(() => {
    const b = document.getElementById('simpleBanner');
    return { visible: b ? b.offsetParent !== null : null, text: b ? b.textContent.replace(/\s+/g, ' ').trim().slice(0, 60) : '' };
  });
  assert.equal(banner.visible, true, 'and the banner says so: ' + banner.text);

  await boot();
  await p.waitForTimeout(600);
  const remembered = await p.evaluate(() => document.getElementById('simpleModeChk').checked);
  assert.equal(remembered, true, 'the choice survives a reload');
  assert.equal(await shown('dl'), false, 'and the advanced cards are still hidden after it');

  await p.evaluate(() => { const b = document.getElementById('simpleBannerOff'); if (b) b.click(); });
  await p.waitForTimeout(700);
  for (const id of advanced) assert.equal(await shown(id), true, id + ' comes back with one tap');

  console.log('Round 9349: Simple mode hid ' + advanced.length + ' advanced cards, kept ' + everyday.length + ' everyday ones, said so, survived a reload and came back in one tap');
  process.exit(0);
});
