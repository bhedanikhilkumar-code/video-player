// GUARD-BUDGET: 130 s - boots the page once in Gujarati, opens the settings card, presses Reset to default and reads the
// dialog it raises, then cancels. It never confirms: confirming a reset puts the app back to English.
// Run: node tests/round16733-the-reset-confirm-speaks-the-app-language.browser.cjs
// Round 16733 (w2): with the app in Gujarati the Reset to default confirm answered in English - one long English sentence
// with Gujarati buttons under it. The sentence goes through T(), but the table had no entry for it, so T() fell back to
// the English key. Measured at 390x844.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.addInitScript(() => {
    try {
      if (!localStorage.getItem('vp-guard16733-seeded')) {
        Object.keys(localStorage).forEach((k) => { if (k.indexOf('vp-') === 0) localStorage.removeItem(k); });
        localStorage.setItem('vp-guard16733-seeded', '1');
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'gu', langPick360: true, lowFxHinted: true }));
        const f = ['a', 'b'].map((x, i) => ({ id: 'vid0' + x + '00000' + x, title: 'Clip ' + x.toUpperCase(), ts: i }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: f, later: [], hist: [] }));
      }
    } catch (e) {}
  });
  await boot();
  await p.waitForTimeout(1800);
  for (const s of ['library', 'settings']) {
    await p.evaluate((x) => { try { window.vpExpandSection(x); } catch (e) {} }, s);
    await p.waitForTimeout(300);
  }
  const gujarati = (t) => /[\u0A80-\u0AFF]/.test(t);
  const englishOnly = (t) => t.length > 40 && !/[\u0900-\u097F\u0A80-\u0AFF]/.test(t);

  const spoke = await p.evaluate(() => {
    const b = document.getElementById('favSortLenBtn') || document.querySelector('.chip');
    return b ? (b.textContent || '').trim() : '';
  });
  assert.ok(gujarati(spoke), 'the guard starts with the app in Gujarati, a chip reads: ' + JSON.stringify(spoke));

  const pressed = await p.evaluate(() => {
    const b = document.getElementById('resetAllBtn');
    if (!b) return 'missing';
    b.scrollIntoView({ block: 'center' });
    b.click();
    return 'pressed';
  });
  assert.equal(pressed, 'pressed', 'the Reset to default control is on the settings card');
  await p.waitForTimeout(900);

  const dlg = await p.evaluate(() => {
    const vis = (e) => e && e.getBoundingClientRect().width > 0;
    const d = [...document.querySelectorAll('dialog[open], [role="dialog"], #vpAskBg')].filter(vis)[0];
    if (!d) return { text: '', btns: [] };
    return {
      text: (d.textContent || '').replace(/\s+/g, ' ').trim(),
      btns: [...d.querySelectorAll('button')].filter(vis).map((b) => (b.textContent || '').trim()),
    };
  });

  // cancel before asserting, so a failed run never leaves the app reset
  await p.evaluate(() => {
    const vis = (e) => e && e.getBoundingClientRect().width > 0;
    const d = [...document.querySelectorAll('dialog[open], [role="dialog"], #vpAskBg')].filter(vis)[0];
    if (!d) return;
    const b = [...d.querySelectorAll('button')].filter(vis)[0];
    if (b) b.click();
  });

  assert.ok(dlg.text.length > 40, 'the control raises a dialog that explains itself: ' + JSON.stringify(dlg.text.slice(0, 120)));
  assert.doesNotMatch(dlg.text, /Reset all settings to their defaults\?/, 'the reset confirm is not the raw English key: ' + JSON.stringify(dlg.text.slice(0, 160)));
  assert.ok(englishOnly(dlg.text.replace(dlg.btns.join(' '), '')) === false, 'the reset confirm reads in the app language, got: ' + JSON.stringify(dlg.text.slice(0, 160)));
  assert.ok(gujarati(dlg.text), 'and the body is Gujarati: ' + JSON.stringify(dlg.text.slice(0, 160)));
  assert.match(dlg.text, /ડિફોલ્ટ/, 'it still says what a default reset is');
  assert.ok(dlg.btns.length >= 2, 'both answers are there: ' + JSON.stringify(dlg.btns));
  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS the Reset to default confirm speaks the app language: ' + JSON.stringify(dlg.text.slice(0, 90)));
});
