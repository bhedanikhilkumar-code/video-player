// w6: the toast's dismiss button was named twice from two hand-typed translations of "Dismiss". The button sets its own
// aria-label through T("Dismiss") when it is built (hi "बंद करें", gu "બંધ કરો"), and the static I18N_ARIA row for
// #vpToastClose carried different words ("हटाएं" / "દૂર કરો", the word for Remove), applied on every language repaint.
// Measured on base: startup says Close and the same element says Remove after a repaint, in hi and gu.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  const words = { hi: 'बंद करें', gu: 'બંધ કરો' };
  const seen = [];
  for (const lang of ['hi', 'gu']) {
    await p.addInitScript((l) => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({lang: l, langPick360: true}));
    }, lang);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325, null, {timeout: 60000});
    await p.waitForTimeout(1500);
    const startup = await p.evaluate(() => {
      if (!document.getElementById('vpToastClose') && typeof window.toast === 'function') window.toast('probe');
      const b = document.getElementById('vpToastClose');
      return b ? b.getAttribute('aria-label') : null;
    });
    assert.ok(startup, 'the toast dismiss button is not on the page in ' + lang);
    await p.evaluate(() => window.__vpApplyLang());
    await p.waitForTimeout(500);
    const after = await p.evaluate(() => { const b = document.getElementById('vpToastClose'); return b ? b.getAttribute('aria-label') : null; });
    seen.push(lang + ': startup ' + JSON.stringify(startup) + ', after repaint ' + JSON.stringify(after));
    assert.equal(after, startup, 'the toast dismiss button changes its name on a repaint in ' + lang + ' - ' + JSON.stringify(startup) + ' then ' + JSON.stringify(after));
    assert.equal(startup, words[lang], 'the toast dismiss button does not carry the word T("Dismiss") gives in ' + lang + ': ' + JSON.stringify(startup));
  }
  console.log('PROBE PASS toast dismiss name holds across a repaint: ' + seen.join('; '));
}).catch((e) => { console.error('PROBE FAIL', e && e.message); process.exit(1); });
