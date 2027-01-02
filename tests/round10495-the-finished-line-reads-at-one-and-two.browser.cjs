/* Round 10495 (w2): the download batch's finished line, read at both counts in both languages.

   The line is a notification body built from "{done} finished, {failed} failed.", and its Hindi and Gujarati rows carried
   an agreeing verb in both halves - "1 पूरे हुए" and "1 नहीं हुए" are not Hindi, and their Gujarati twins are not
   Gujarati either. The count 1 breaks one half in either order, so no fixed wording of that template could be right.

   The line now names a value beside a label, which agrees with nothing: "पूर्ण: 1 · विफल: 2". This guard captures the
   real body the app builds - not a substitution - at 1+2 and 2+1, in English, Hindi and Gujarati, prints what each
   reads, and asserts the exact strings. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // The body only exists when the tab is hidden and notifications are allowed, so both are set before the call.
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'), { dlAlert355: true, lang: 'en', langPick360: true })));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    window.__w2bodies = [];
    window.Notification = function (title, opts) { window.__w2bodies.push((opts && opts.body) || ''); };
    window.Notification.permission = 'granted';
    window.Notification.requestPermission = () => Promise.resolve('granted');
  });
  const read = async (done, failed) => p.evaluate(([d, f]) => {
    window.__w2bodies = [];
    window.__vpDlQDrained355(d, f);
    return window.__w2bodies[0] || null;
  }, [done, failed]);
  const seen = {};
  const expect = {
    en: { oneTwo: '1 finished, 2 failed.', twoOne: '2 finished, 1 failed.' },
    hi: { oneTwo: 'पूर्ण: 1 · विफल: 2', twoOne: 'पूर्ण: 2 · विफल: 1' },
    gu: { oneTwo: 'પૂર્ણ: 1 · નિષ્ફળ: 2', twoOne: 'પૂર્ણ: 2 · નિષ્ફળ: 1' },
  };
  for (const lg of ['en', 'hi', 'gu']) {
    if (lg !== 'en') {
      await p.locator('#langBtn').click();
      await p.waitForFunction((l) => document.documentElement.lang === l && document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', lg, { timeout: 15000 });
      await p.waitForTimeout(600);
    }
    seen[lg] = { oneTwo: await read(1, 2), twoOne: await read(2, 1) };
    console.log(lg + ' 1+2 reads: ' + seen[lg].oneTwo);
    console.log(lg + ' 2+1 reads: ' + seen[lg].twoOne);
    assert.equal(seen[lg].oneTwo, expect[lg].oneTwo, lg + ' at 1+2');
    assert.equal(seen[lg].twoOne, expect[lg].twoOne, lg + ' at 2+1');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the finished line reads correctly at 1+2 and 2+1 in English, Hindi and Gujarati');
});
