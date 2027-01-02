// Round @ROUND@ (lane w17): four sentences answer Hindi and Gujarati from boot, with no handler having run.
// Measured before the fix on the live page: these four carry hi/gu rows in the bundle and still answered with the English
// sentence in both languages, because the row was registered inside a handler instead of the page's top-level table - a
// reader who switched to Hindi read English and nothing told them. This asks the page directly, from boot, in each
// language, and only then looks at the bundle: a row that is registered late cannot satisfy it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, origin }) => {
  const KEYS = [
    'It loops {a} to {b}.',
    '1 saved offline session came with this backup. Its copies stay on the device that saved them.',
    '{n} saved offline sessions came with this backup. Their copies stay on the device that saved them.',
    'not saved: browser storage is full or blocked',
  ];
  const page = require('./page-source.cjs')();
  for (const k of KEYS) {
    assert.ok(page.includes('T(' + JSON.stringify(k) + ')') || page.includes('T0(' + JSON.stringify(k) + ')'),
      'the page asks for this sentence: ' + k.slice(0, 50));
  }
  await p.goto(origin + '/index.html?v=dQw4w9WgXcQ', { waitUntil: 'domcontentloaded' });
  const wrong = [];
  for (const lg of ['hi', 'gu']) {
    for (let i = 0; i < 4; i++) {
      if ((await p.evaluate(() => document.documentElement.lang)) === lg) break;
      await p.locator('#langBtn').click();
      await p.waitForFunction(() => document.querySelector('#langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 15000 });
    }
    assert.equal(await p.evaluate(() => document.documentElement.lang), lg, 'the page is in ' + lg);
    // no handler has run for these sentences: this is the page as it boots, after the language switch and one repaint
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))));
    for (const [k, v] of await p.evaluate(ks => ks.map(k => [k, window.T(k)]), KEYS)) {
      if (v === k) wrong.push(lg + ': ' + k.slice(0, 70));
    }
  }
  assert.deepEqual(wrong, [], 'every one of the four answers in its own language from boot');
  console.log('PASS the four sentences answer Hindi and Gujarati from boot, with no handler having run');
});
