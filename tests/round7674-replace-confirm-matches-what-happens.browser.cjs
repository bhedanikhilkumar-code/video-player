// GUARD-BUDGET: 110 s - measured 82.0 s under pool load on 2026-12-24 (three browser guards at a time on
// one CPU, the shape a landing samples in), against a 60 s default this box does not fit.
// Run: node tests/round7674-replace-confirm-matches-what-happens.browser.cjs
// Round 7674: round 7673 made loading a collection stop the queue's own playback, but the confirmation shown before
// it still said the current source "will not be started or stopped" - the app telling the user the opposite of what
// it does next.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify([
      { id: 'col1', name: 'Evening set', items: [{ url: 'https://example.com/a.mp3', name: 'a.mp3' }] }
    ]));
  });
  await boot();
  // the confirmation only appears when the queue already holds something
  await p.evaluate(() => window.__vpMediaQueue349.replace([{ url: 'https://example.com/now.mp3', name: 'now.mp3' }]));
  await p.evaluate(() => {
    const card = document.getElementById('mediaCollections349');
    if (card) { card.open = true; }
  });
  await p.waitForTimeout(200);
  const clicked = await p.evaluate(() => {
    const btns = Array.prototype.slice.call(document.querySelectorAll('#mediaCollections349 button'));
    const b = btns.filter(x => (x.textContent || '').indexOf('Load collection into media queue') >= 0)[0];
    if (!b) return false;
    b.click(); return true;
  });
  assert.ok(clicked, 'the load-collection button is there');
  await p.waitForTimeout(400);
  const ask = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg || bg.hidden) return '';
    return (bg.textContent || '').trim();
  });
  assert.ok(ask, 'the confirmation appeared: ' + JSON.stringify(ask.slice(0, 200)));
  assert.ok(!/will not be started or stopped/.test(ask), 'it no longer promises the current source will not be stopped; it said ' + JSON.stringify(ask.slice(0, 240)));
  assert.match(ask, /Queue playback stops; the collection does not start on its own\./, 'it says what actually happens: ' + JSON.stringify(ask.slice(0, 240)));
  // close the confirmation before touching anything else
  await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    const btns = Array.prototype.slice.call(bg.querySelectorAll('button'));
    const cancel = btns.filter(b => /Cancel/.test(b.textContent || ''))[0] || btns[btns.length - 1];
    if (cancel) cancel.click();
  });
  await p.waitForTimeout(300);
  for (const [lang, re_] of [['hi', /[\u0900-\u097F]/], ['gu', /[\u0A80-\u0AFF]/]]) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 60000 });
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang);
    const t = await p.evaluate(() => window.T("Replace this tab's media queue? Queue playback stops; the collection does not start on its own."));
    assert.match(t, re_, 'the sentence a ' + lang + ' reader sees: ' + JSON.stringify(t));
  }
  assert.deepEqual(errors, []);
  console.log('PASS the replace confirmation says the queue playback stops, which is what happens');
}).catch(e => { console.error(e); process.exitCode = 1; });
