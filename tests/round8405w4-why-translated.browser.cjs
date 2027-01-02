// Round 8405 (worker 4): a sentence the helper writes reaches T() as a variable, so the literal-key guard cannot see it.
//
// That is how the first four reason lines shipped as English on a Hindi page with both translation guards green. This
// test reads the reason lines as they are painted in Hindi and in Gujarati, and asks the helper which of its sentences
// still have no rows - so the next variable-passed sentence fails here instead of shipping.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const CONTROLS = ['mediaImportDiscard347', 'mediaImportAdd347', 'mediaQueuePrev347', 'mediaQueueStop347'];
  const read = () => p.evaluate((ids) => {
    const out = {};
    for (const id of ids) {
      const c = document.getElementById(id);
      if (!c) { out[id] = null; continue; }
      const ref = c.getAttribute('aria-describedby');
      out[id] = { ref: ref || '', said: ref ? ((document.getElementById(ref) || {}).textContent || '').trim() : '' };
    }
    out.missing = window.__vpWhyMissingRows ? window.__vpWhyMissingRows() : ['no hook'];
    out.used = (window.__vpWhyUsed || []).length;
    return out;
  }, CONTROLS);

  for (const [lang, script, label] of [['hi', /[\u0900-\u097F]/, 'Hindi'], ['gu', /[\u0A80-\u0AFF]/, 'Gujarati']]) {
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate((l) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ theme: 'light', lang: l, langPick360: true, lowFxHinted: true }));
    }, lang);
    await boot();
    // the saved language is applied after the cards paint, so give the lines a moment to be corrected before reading
    await p.waitForFunction((re) => {
      const ids = ['mediaImportDiscard347', 'mediaImportAdd347', 'mediaQueuePrev347', 'mediaQueueStop347'];
      return ids.every((id) => {
        const c = document.getElementById(id);
        const ref = c && c.getAttribute('aria-describedby');
        const t = ref ? ((document.getElementById(ref) || {}).textContent || '') : '';
        return new RegExp(re).test(t);
      });
    }, script.source, { timeout: 4000 }).catch((e) => { throw new Error('round8405w4: the lines never came back in the saved language, so the wording read below is not the switch this guard measures: ' + e.message); });
    const r = await read();
    console.log('  ' + label + ': ' + CONTROLS.map((id) => r[id] && r[id].said).filter(Boolean).join(' | '));
    assert.ok(r.used >= 4, 'the helper should have written at least four sentences by now, saw ' + r.used);
    assert.deepEqual(r.missing, [], 'every sentence the helper writes must have ' + label + ' rows; missing: ' + r.missing.join(' / '));
    for (const id of CONTROLS) {
      assert.ok(r[id], id + ' is on the page');
      assert.ok(r[id].ref, id + ' must reference a reason line');
      assert.ok(script.test(r[id].said), id + ' must read in ' + label + ', got "' + r[id].said + '"');
    }
  }
  console.log('PASS: every reason line the disabled-control helper writes reads in Hindi and in Gujarati, and the guard ' +
    'reports no sentence without rows');
});
