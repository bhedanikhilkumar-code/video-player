// Run: node tests/round7675-collections-hint-matches-what-loading-does.browser.cjs
// Round 7675: the collections hint still said loading "changes only the queue and turns its automatic next off". Round
// 7670 stopped loading from touching Automatic next and round 7673 made it stop queue playback, so the hint described
// behaviour the app no longer had.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { const c = document.getElementById('mediaCollections349'); if (c) c.open = true; });
  await p.waitForTimeout(200);
  const hint = await p.evaluate(() => (document.getElementById('mediaCollectionsHint349') || {}).textContent || '');
  assert.ok(!/turns its automatic next off/.test(hint), 'the hint no longer says loading turns Automatic next off; it said ' + JSON.stringify(hint.slice(0, 300)));
  assert.match(hint, /keeps your Automatic next setting/, 'it says the setting is kept: ' + JSON.stringify(hint.slice(0, 300)));
  assert.match(hint, /stops queue playback/, 'and that loading stops queue playback: ' + JSON.stringify(hint.slice(0, 300)));
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => {
      const el = document.getElementById('mediaCollectionsHint349');
      return el ? el.textContent || '' : '';
    });
    assert.match(t, re_, 'the hint a ' + lang + ' reader sees is translated: ' + JSON.stringify(t.slice(0, 160)));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the collections hint says what loading a collection really does');
}).catch(e => { console.error(e); process.exitCode = 1; });
