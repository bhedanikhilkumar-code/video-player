/* Round 6133 (w2): a setting that does not survive a reload is not a setting. The settings surface is
   chips with aria-pressed, not inputs - a first attempt at this sweep looked for checkboxes under
   #controls, found none, and passed while measuring nothing, so the selector here is the pressed
   chips and the count is asserted before anything is compared.
   Exemptions are by name, not by pattern, and the list is asserted, so a new session-only control
   has to be added deliberately instead of quietly passing. Each is a mode or an action rather than a
   saved preference: cinema mode, touch lock, and the start/stop chips for the tool panels are
   session state; the A-B loop chips belong to the video being played, not to the device.
   subtitle-off is the one worth the evidence: #subOff314 is "Own subtitles: on", the switch for the
   reader's own subtitle file - not the video's captions, which are a saved preference (prefs.cc) and
   a different control. The file itself is memory only: there is no storage key for own subtitles and
   `shown` is set back to true whenever a file loads, so after a reload there is no file for "off" to
   apply to and the chip is hidden. Keeping it exempt is a decision about scope, not an oversight.
   Measured on main: 61 chips toggle, 50 survive the reload, and the 11 that do not are the list
   below.

   The selects are swept too, because not every setting is a chip. Three of the five are pickers -
   the action and value you are about to add a cue for, and the action you are about to bind - and
   those reset by design; the quiet-hours pair are settings and survive. Both lists are asserted. */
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
  // selects: the quiet-hours pair are settings, the other three are pickers for what you are about
  // to add, which reset by design
  const PICKERS = ['ycAction514', 'ycValue514', 'xkAct280'];
  const selChanged = await p.evaluate(() => {
    const out = [];
    for (const sel of document.querySelectorAll('#controls select')) {
      if (!sel.id || sel.options.length < 2) continue;
      const next = [...sel.options].map((o) => o.value).find((v) => v !== sel.value);
      sel.value = next; sel.dispatchEvent(new Event('change', { bubbles: true }));
      if (sel.value === next) out.push([sel.id, next]);
    }
    return out;
  });
  assert.ok(selChanged.length >= 4, 'enough selects change to make this meaningful: ' + selChanged.length);
  await p.reload();
  await p.waitForTimeout(1600);
  await openAll();
  await p.waitForTimeout(500);
  const selAfter = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#controls select')].filter((s) => s.id).map((s) => [s.id, s.value])));
  const selLost = selChanged.filter(([id, next]) => selAfter[id] !== next).map(([id, next]) => [id, next, selAfter[id]]);
  const selUnexpected = selLost.filter(([id]) => !PICKERS.includes(id));
  const pickerGone = PICKERS.filter((id) => !selLost.some(([l]) => l === id));
  assert.deepEqual(pickerGone, [], 'a picker in the list now persists - drop it from the list: ' + JSON.stringify(pickerGone));
  if (selUnexpected.length) {
    console.error('FAIL: ' + selUnexpected.length + ' selects did not survive the reload:');
    selUnexpected.forEach(([id, next, back]) => console.error(' - ' + id + ': set to ' + next + ', came back ' + back));
    throw new Error('a select setting does not survive a reload');
  }
  // Cycling buttons are the third shape: they store through prefs like the quiet hours, carry no
  // aria-pressed and are not selects, so neither sweep above sees them.
  // Two things this sweep had to get right before it was worth anything:
  // - the click must move the words away from what they were at boot, and it is that new value the
  //   reload has to reproduce. Comparing the post-click text with the post-reload text alone passes a
  //   button stuck at one value, because it records the same string twice.
  // - the language button is swept last and on its own. It repaints every other chip into another
  //   language, so with it in the same pass a chip stuck at one size still "changes" its words and
  //   looks fine. That is exactly how the first version of this sweep passed a mutated chip.
  const CYCLERS = ['themeBtn', 'miniSizeBtn304', 'ccBtn', 'ccMuteBtn', 'ccSizeBtn307', 'subSizeBtn329'];
  const atBoot = await p.evaluate((ids) => Object.fromEntries(ids.map((id) => { const el = document.getElementById(id); return [id, el ? (el.textContent || '').trim() : '(missing)']; })), CYCLERS);
  const afterClick = await p.evaluate((ids) => {
    const out = {};
    for (const id of ids) { const b = document.getElementById(id); if (!b) continue; b.click(); out[id] = (b.textContent || '').trim(); }
    return out;
  }, CYCLERS);
  const stuck = CYCLERS.filter((id) => atBoot[id] === '(missing)' || afterClick[id] === atBoot[id]);
  assert.deepEqual(stuck, [], 'cycling buttons whose click no longer moves their words: ' + JSON.stringify(stuck));
  await p.reload();
  await p.waitForTimeout(1600);
  const afterReload = await p.evaluate((ids) => Object.fromEntries(ids.map((id) => { const el = document.getElementById(id); return [id, el ? (el.textContent || '').trim() : '(missing)']; })), CYCLERS);
  const cycLost = CYCLERS.filter((id) => afterReload[id] !== afterClick[id]).map((id) => [id, afterClick[id], afterReload[id]]);
  if (cycLost.length) {
    console.error('FAIL: ' + cycLost.length + ' cycling buttons did not survive the reload:');
    cycLost.forEach(([id, now, back]) => console.error(' - ' + id + ': set to ' + JSON.stringify(now) + ', came back ' + JSON.stringify(back)));
    throw new Error('a cycling setting does not survive a reload');
  }

  // the language button last: it repaints every other chip, so it cannot share the pass above
  const langBoot = await p.evaluate(() => document.getElementById('langBtn').textContent.trim());
  await p.evaluate(() => document.getElementById('langBtn').click());
  const langAfter = await p.evaluate(() => document.getElementById('langBtn').textContent.trim());
  assert.notEqual(langAfter, langBoot, 'the language button changes the language: ' + langAfter);
  await p.reload();
  await p.waitForTimeout(1600);
  const langReload = await p.evaluate(() => document.getElementById('langBtn').textContent.trim());
  assert.equal(langReload, langAfter, 'the language survives a reload: ' + langReload);

  console.log('Round 6133 settings: ' + flipped.length + ' chips toggled, ' + (flipped.length - lost.length) + ' survived the reload, ' + lost.length + ' session-only as listed; ' + selChanged.length + ' selects changed, ' + (selChanged.length - selLost.length) + ' survived, ' + selLost.length + ' pickers; ' + CYCLERS.length + ' cycling buttons moved and survived, language button last');
});
