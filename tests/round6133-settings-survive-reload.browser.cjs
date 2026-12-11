/* Round 6133 (w2): a setting that does not survive a reload is not a setting. The settings surface is
   chips with aria-pressed, not inputs - a first attempt at this sweep looked for checkboxes under
   #controls, found none, and passed while measuring nothing, so the selector here is the pressed
   chips and the count is asserted before anything is compared.
   Exemptions are by name, not by pattern, and the list is asserted, so a new session-only control
   has to be added deliberately instead of quietly passing. Each is a mode or an action rather than a
   saved preference: cinema mode, touch lock, and the start/stop chips for the tool panels are
   session state; the subtitle-off and A-B loop chips belong to the video being played, not to the
   device. Measured on main: 61 chips toggle, 50 survive the reload, and the 11 that do not are the
   list below. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, origin }) => {
  await boot();
  const openAll = () => p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await openAll();
  await p.waitForTimeout(700);

  const SESSION_ONLY = ['cinemaBtn', 'lockBtn', 'dvBtn288', 'techStatsBtn506', 'picCompare266', 'metroGo331', 'swGo417', 'ivGo419', 'subOff314', 'abToggle', 'voiceBtn269'];

  const chips = await p.evaluate(() => [...document.querySelectorAll('#controls [aria-pressed]')].filter((c) => c.id).map((c) => c.id));
  assert.ok(chips.length > 60, 'the settings surface should offer pressed chips: ' + chips.length);

  const flipped = await p.evaluate(() => {
    const out = [];
    for (const c of document.querySelectorAll('#controls [aria-pressed]')) {
      if (!c.id) continue;
      const was = c.getAttribute('aria-pressed');
      c.click();
      const now = c.getAttribute('aria-pressed');
      if (was !== now) out.push([c.id, now]);
    }
    return out;
  });
  assert.ok(flipped.length > 40, 'enough chips toggle to make this meaningful: ' + flipped.length);

  await p.reload();
  await p.waitForTimeout(1600);
  await openAll();
  await p.waitForTimeout(500);
  const after = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#controls [aria-pressed]')].filter((c) => c.id).map((c) => [c.id, c.getAttribute('aria-pressed')])));
  const lost = flipped.filter(([id, now]) => after[id] !== now).map(([id, now]) => [id, now, after[id]]);

  const unexpected = lost.filter(([id]) => !SESSION_ONLY.includes(id));
  const missingExemptions = SESSION_ONLY.filter((id) => !lost.some(([l]) => l === id));
  assert.deepEqual(missingExemptions, [], 'a chip in the session-only list now persists - drop it from the list: ' + JSON.stringify(missingExemptions));
  if (unexpected.length) {
    console.error('FAIL: ' + unexpected.length + ' settings did not survive the reload:');
    unexpected.forEach(([id, now, back]) => console.error(' - ' + id + ': set to ' + now + ', came back ' + back));
    throw new Error('a setting does not survive a reload');
  }
  console.log('Round 6133 settings: ' + flipped.length + ' chips toggled, ' + (flipped.length - lost.length) + ' survived the reload, ' + lost.length + ' session-only as listed');
});
