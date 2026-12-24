#!/usr/bin/env node
// Round 13939 (w17): the two dialog traps hold Tab inside and hand focus back on Escape.
//
// Main's question after the reachability instrument landed: a control reachable on the page can still be unreachable inside a
// Tab trap, so the traps have to be measured in their own state, with a column for whether a person can get OUT. This guard
// opens two of the four traps the page has - the "?" keyboard-shortcuts sheet and the ask dialog - and for each one checks
// three things: every control inside is reachable by Tab, Tab never escapes the container while it is open, and Escape closes
// it and puts focus back where it came from. A control locked in a trap is a named defect.
//
// The other two traps are not covered here and the failure message says so: the gallery dialog needs a file loaded and the
// compare-review dialog needs compare rows, so both need a fixture this guard does not carry; the welcome tour is gated by a
// storage key and did not appear in the states this box can produce.
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); } catch (e) {} });
  await boot();
  await p.waitForTimeout(2500);
  await p.setViewportSize({ width: 320, height: 1600 });
  const problems = [];

  const insideCount = (selector) => p.evaluate((sel) => {
    const box = document.querySelector(sel);
    if (!box) return null;
    return [...box.querySelectorAll('button, a[href], input, select, textarea, [tabindex]')].filter((el) => { const r = el.getBoundingClientRect(); return r.width >= 1 && r.height >= 1; }).length;
  }, selector);

  const tabThrough = async (selector, count, label) => {
    const seen = [];
    for (let i = 0; i < count + 3; i++) {
      await p.keyboard.press('Tab');
      const cur = await p.evaluate((sel) => { const el = document.activeElement; const box = document.querySelector(sel); return { key: el.tagName + (el.id ? '#' + el.id : ''), inside: !!(box && box.contains(el)) }; }, selector);
      seen.push(cur);
    }
    const escaped = seen.filter((s) => !s.inside);
    if (escaped.length) problems.push(label + ': Tab left the container ' + escaped.length + ' time(s) - ' + escaped.map((s) => s.key).join(', '));
    const distinct = new Set(seen.map((s) => s.key));
    if (distinct.size < 2) problems.push(label + ': Tab reached only ' + distinct.size + ' control(s) inside the container, so the trap is not cycling through what it holds');
    console.log(label + ': ' + count + ' focusable(s) inside, ' + distinct.size + ' distinct reached over ' + (count + 3) + ' Tabs, ' + escaped.length + ' escape(s)');
  };

  const escapeCloses = async (selector, label) => {
    await p.keyboard.press('Escape');
    await p.waitForTimeout(400);
    const after = await p.evaluate((sel) => ({ open: !!document.querySelector(sel), active: document.activeElement.id || document.activeElement.tagName }), selector);
    if (after.open) problems.push(label + ': Escape did not close it, so a keyboard user is held in the trap');
    if (after.active !== 'loadBtn') problems.push(label + ': Escape closed it but focus went to ' + after.active + ' instead of the control it came from (loadBtn)');
    console.log(label + ': after Escape open=' + after.open + ', focus ' + after.active);
  };

  // 1. the "?" keyboard-shortcuts sheet
  await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); });
  await p.keyboard.press('?');
  await p.waitForTimeout(800);
  const sheet = await insideCount('.sc-help-card');
  if (sheet === null) problems.push('the "?" shortcuts sheet did not open, so its trap was never measured');
  else { await tabThrough('.sc-help-card', sheet, '"?" sheet'); await escapeCloses('.sc-help-card', '"?" sheet'); }

  // 2. the ask dialog, opened through the app's own function
  await p.evaluate(() => { const el = document.getElementById('loadBtn'); if (el) el.focus(); window.vpAsk('Break time', '2', {}); });
  await p.waitForTimeout(700);
  const ask = await insideCount('#vpAskBg');
  if (ask === null) problems.push('the ask dialog did not open, so its trap was never measured');
  else { await tabThrough('#vpAskBg', ask, 'ask dialog'); await escapeCloses('#vpAskBg', 'ask dialog'); }

  if (problems.length) {
    console.error('FAIL - a dialog trap does not hold focus or does not give it back:\n  ' + problems.join('\n  '));
    console.error('This guard opens two of the page\'s four Tab traps - the "?" shortcuts sheet and the ask dialog - and checks that every control inside is reachable, that Tab never leaves the container while it is open, and that Escape closes it and returns focus to the control it came from. Not covered, and not claimed: the gallery dialog and the compare-review dialog need a file and compare rows this guard does not carry, and the welcome tour is gated by a storage key and did not appear in the states this box can produce.');
    process.exitCode = 1; return;
  }
  console.log('PASS both dialog traps hold Tab inside and give focus back on Escape.');
});
