// Round 17507 (lane w30): the update check answers honestly on a page with no saved copy.
//
// The row offers one control (#updateCheckBtn) and one sentence (#updateCheckMsg). This page has no service-worker
// controller - the harness blocks service workers - so there is no saved copy to update, and the app's own answer for
// that state is "Could not check - this page has no saved copy to update yet. Reload it and try again." The guard pins
// that sentence in English and Hindi and pins the label back to "Check for updates": the "A new version is ready -
// reload the page to use it." branch and its "Reload now" label need a controller this harness cannot give the page,
// so they are not pinned here and this file says so rather than pretending to cover them.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const run = (lang) => async ({ p, boot }) => {
  await p.evaluate((lang) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, lowFxHinted: true, langPick360: true }));
  }, lang);
  await boot();
  await p.waitForTimeout(1400);
  // The row lives in #help-body, which is hidden until Help is opened. The section's toggle sits thousands of pixels
  // down a page that keeps re-rendering, so a pointer click on it times out on this tree (measured: scrollIntoViewIfNeeded
  // then click, 6 s, twice); the toggle's own handler is what opens the section, so it is called directly and the row's
  // on-screen state is asserted below before anything is pressed.
  await p.evaluate(() => { const t = document.querySelector('#help .sec-toggle'); if (t) t.click(); });
  await p.waitForFunction(() => { const b = document.getElementById('help-body'); return !!b && !b.hidden; }, null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(400);
  const state = await p.evaluate(() => {
    const b = document.getElementById('updateCheckBtn'), m = document.getElementById('updateCheckMsg');
    return { rects: b ? b.getClientRects().length : 0, label: b ? String(b.textContent || '').trim() : null, msg: m ? String(m.textContent || '').trim() : null,
      controller: !!(navigator.serviceWorker && navigator.serviceWorker.controller) };
  });
  assert.ok(state.rects > 0, 'premise: the update row is on screen once Help is open: ' + JSON.stringify(state));
  assert.strictEqual(state.controller, false, 'premise: this page has no service-worker controller, so the no-saved-copy branch is the reachable one: ' + JSON.stringify(state));
  const words = await p.evaluate(() => {
    const T = window.T || ((x) => x);
    return { noCopy: T('Could not check - this page has no saved copy to update yet. Reload it and try again.'),
      ready: T('A new version is ready - reload the page to use it.'), check: T('Check for updates') };
  });
  assert.strictEqual(state.label, words.check, 'premise: the row starts by offering a check: ' + JSON.stringify({ state, words }));
  await p.locator('#updateCheckBtn').first().click({ timeout: 15000 });
  await p.waitForFunction((w) => { const m = document.getElementById('updateCheckMsg'); return !!m && String(m.textContent || '').trim() === w; }, words.noCopy, { timeout: 8000 })
    .catch(() => {});
  const after = await p.evaluate(() => {
    const b = document.getElementById('updateCheckBtn'), m = document.getElementById('updateCheckMsg');
    return { label: b ? String(b.textContent || '').trim() : null, msg: m ? String(m.textContent || '').trim() : null };
  });
  assert.strictEqual(after.msg, words.noCopy, 'the update row did not give its own answer for a page with no saved copy: ' + JSON.stringify({ after, words }));
  assert.notStrictEqual(after.msg, words.ready, 'the row claimed a new version is ready on a page with no saved copy: ' + JSON.stringify(after));
  assert.strictEqual(after.label, words.check, 'the label moved off "Check for updates" although pressing it would only check again: ' + JSON.stringify({ after, words }));
  console.log('GREEN the-update-check-answers-honestly', lang, '|', after.label, '|', after.msg);
};

(async () => {
  await harness(run('en'));
  await harness(run('hi'));
})().catch((e) => { console.error('HARNESS-FAIL', e && e.message); process.exit(1); });
