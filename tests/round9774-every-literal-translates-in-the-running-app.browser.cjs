// Round 9774 (w2): the coverage audit answers "is there a row in the file", and the app answers "does the sentence come
// out translated". Those two disagreed: six keys passed the audit while the app showed English, because the row was
// registered by a module that had not initialised. A coverage test that says covered while the app says English is worse
// than no test, so this one asks the app.
//
// Every T() literal in index.html is collected from the file, then passed to window.T() with the app running in hi and
// then gu and every card opened, so the lazy modules have registered their rows. Three literals are allowed to come back
// unchanged because they are the same in all three languages: the product name and two audio units.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SAME_IN_EVERY_LANGUAGE = ['YouTube', 'BPM', 'RMS (dBFS)'];

function literals() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const seen = new Set();
  const re = /\bT\(\s*(['"])((?:\\.|(?!\1)[^\\])*)\1/g;
  let m;
  while ((m = re.exec(src))) {
    let real;
    try { real = new Function('return ' + m[1] + m[2] + m[1])(); } catch (e) { continue; }
    if (/[A-Za-z]/.test(real) && real.length > 2) seen.add(real);
  }
  return [...seen];
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const all = literals();
  assert.ok(all.length > 4000, 'the literal scan found the file (' + all.length + ' literals)');
  for (const lang of ['hi', 'gu']) {
    await p.evaluate((l) => {
      const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      s.lang = l; s.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
    }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    // Every card opened, twice with a pause: the first pass initialises the lazy modules, the second catches the ones
    // that only exist once their parent has painted.
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(2500);
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p.waitForTimeout(1500);
    const english = await p.evaluate((arr) => arr.filter((x) => { try { return window.T(x) === x; } catch (e) { return false; } }), all);
    const unexpected = english.filter((x) => SAME_IN_EVERY_LANGUAGE.indexOf(x) < 0).sort();
    assert.deepEqual(unexpected, [], lang + ': every literal reads in this language in the running app');
  }
  assert.deepEqual(errors, []);
  console.log('PASS every T() literal translates in the running app, in Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
