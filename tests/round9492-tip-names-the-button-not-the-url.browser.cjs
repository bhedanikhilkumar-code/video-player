// Round 9492 (w2): the second tip on the first screen taught a URL query string instead of naming the button.
//
// Walking the app as someone who is not technical, the line read "You can also open this page with
// ?url=LINK&from=30&to=90 to start and stop at set seconds." A person who has just learned where to paste a link
// cannot follow that: there is no button to press and the address bar is not something they are expected to edit.
// The app already makes such a link itself - the "Share at this time" chip in Share and save copies one that
// carries the second - so the tip now names that chip instead of the syntax.
//
// The check reads the tip in English, Hindi and Gujarati, and checks the name it gives is the name the button
// actually shows in that language, so a later rename of the chip cannot leave the tip pointing at a dead name.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(400);
    const said = (await p.evaluate(() => { const e = document.getElementById('tipsP2'); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; })) || '';
    const label = (await p.evaluate(() => { const b = document.getElementById('shareBtn'); return b ? b.textContent.replace(/^[^A-Za-z\u0900-\u097F\u0A80-\u0AFF]+/, '').replace(/\s+/g, ' ').trim() : ''; })) || '';
    assert.ok(said, lang + ': the tip is on the page');
    // The disagreement the round is about: the tip used to be a query string.
    assert.ok(!/[?&](url|from|to)=/.test(said), lang + ': the tip does not teach a query string (' + said + ')');
    assert.ok(!/LINK/.test(said), lang + ': the tip does not use a placeholder in capitals (' + said + ')');
    // And it points at the control by the name that control really has, in this language.
    assert.ok(label, lang + ': the Share at this time chip is on the page');
    assert.ok(said.indexOf(label) >= 0, lang + ': the tip names the chip as "' + label + '" (' + said + ')');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the tip names the Share at this time chip in all three languages, and no longer teaches a URL');
}).catch((e) => { console.error(e); process.exitCode = 1; });
