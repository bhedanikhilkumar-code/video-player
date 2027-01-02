// GUARD-BUDGET: 220 s - it boots three times (Hindi, Gujarati, English) and reads the storage card before and after a repaint.
// Run: node tests/round17002-the-storage-card-names-english-in-its-own-language.browser.cjs
// Round 17002 (w16): the storage card under Settings is a Hindi or Gujarati sentence with English in it - the summary reads
// "5 एंट्री · 4.2 KB", the hint ends "ब्राउज़र की 5 MB सीमा में है.", every row carries a size like "3.8 KB · कुछ जगह नहीं
// छूटती" and a store key like "vp-prefs.v1" in a <code> - and on the base not one of those runs declares a language, so a
// screen reader reading Hindi keeps the Hindi voice for "KB" and for the store key. The card is built in the bundle after
// the first paint and rebuilt whenever a store changes, so the wrap is a hook, not markup. This guard reads the card in
// Hindi and in Gujarati, before and after a store change, and holds that every Latin run in it sits inside an element that
// declares English, that the words and the rows are still there, and that an English page is left alone.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
const CARD = 'storageCard298';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });

  const open = async (lang) => {
    await boot();
    await p.evaluate((lg) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: 'devpark0001', title: 'devpark 1', archTs: 1700000000000 }]));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg, langPick360: true, lowFxHinted: true }));
    }, lang);
    await boot();
    await p.waitForTimeout(1500);
  };

  const read = () => p.evaluate((id) => {
    const re = /[A-Za-z][A-Za-z0-9+&'.\-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+&'.\-]*)*/g;
    const root = document.getElementById(id);
    if (!root) return { missing: true };
    const rowsEl = document.getElementById('storageRows298');
    const text = (root.textContent || '').replace(/\s+/g, ' ').trim();
    const bare = [], wrapped = [];
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) {
      const t = w.currentNode.nodeValue || '';
      if (!t.trim()) continue;
      const host = w.currentNode.parentElement;
      if (!host || host.closest('script,style')) continue;
      const lang = host.closest('[lang]') ? host.closest('[lang]').getAttribute('lang') : null;
      let m;
      while ((m = re.exec(t))) {
        const run = m[0].trim();
        if (run.length < 2) continue;
        if (lang === 'en') wrapped.push(run);
        else if (!(run.length >= 3 && typeof window.T === 'function' && window.T(run) !== run)) bare.push({ run, lang, where: (host.className || host.tagName || '').toString().slice(0, 20) });
      }
    }
    return {
      text: text.slice(0, 160),
      bare,
      wrapped: wrapped.length,
      spans: root.querySelectorAll('span[lang="en"]').length,
      rows: rowsEl ? rowsEl.children.length : 0,
    };
  }, CARD);

  const problems = [];
  for (const lang of ['hi', 'gu']) {
    await open(lang);
    const before = await read();
    const script = lang === 'hi' ? /[\u0900-\u097F]/ : /[\u0A80-\u0AFF]/;
    if (before.missing) { problems.push({ lang, why: 'the storage card is not on the page' }); continue; }
    if (!script.test(before.text)) problems.push({ lang, why: 'the card is not written in the page script', text: before.text });
    if (before.bare.length) problems.push({ lang, when: 'first paint', bare: before.bare.slice(0, 6) });
    if (!before.spans) problems.push({ lang, why: 'not one run in the card declares English', text: before.text });

    // a store this tab writes rebuilds the rows; the wrap has to come back with them
    await p.evaluate(() => {
      const v = JSON.stringify([{ id: 'devpark0002', title: 'devpark 2', archTs: 1700000001000 }, { id: 'devpark0003', title: 'devpark 3', archTs: 1700000002000 }]);
      localStorage.setItem('vp-archive388.v1', v);
      window.dispatchEvent(new StorageEvent('storage', { key: 'vp-archive388.v1', newValue: v, storageArea: localStorage }));
    });
    await p.waitForTimeout(900);
    let after = await read();
    if (after.rows === before.rows) {
      // this app does not answer a storage event here: make the card rebuild by clearing one row with its own button
      await p.evaluate(() => {
        const b = document.querySelector('#storageRows298 button[data-store298]');
        if (b) b.click();
      });
      await p.waitForTimeout(900);
      after = await read();
    }
    if (after.missing) { problems.push({ lang, why: 'the card went away after a store change' }); continue; }
    if (after.bare.length) problems.push({ lang, when: 'after a store change', bare: after.bare.slice(0, 6) });
  }
  assert.equal(problems.length, 0, 'every Latin run in the storage card declares lang="en", in Hindi and in Gujarati: ' + JSON.stringify(problems.slice(0, 4)));

  // the words and the rows are still there, and the units and the keys are the runs that got the language
  await open('hi');
  const hi = await read();
  assert.ok(/एंट्री/.test(hi.text), 'the summary still carries its Hindi words, got ' + hi.text.slice(0, 80));
  assert.ok(hi.rows >= 3, 'the card still lists its rows, got ' + hi.rows);
  const units = await p.evaluate((id) => Array.from(document.getElementById(id).querySelectorAll('span[lang="en"]')).map((s) => s.textContent), CARD);
  assert.ok(units.some((t) => /KB|MB/.test(t)), 'the size units declare English, got ' + JSON.stringify(units.slice(0, 8)));
  assert.ok(units.some((t) => /^vp-/.test(t)), 'the store keys declare English, got ' + JSON.stringify(units.slice(0, 8)));

  // an English page carries no wrap
  await open('en');
  const en = await read();
  assert.equal(en.spans, 0, 'an English page carries no language spans, got ' + en.spans);

  console.log('PASS round17002: the storage card names English in its own language, in Hindi and in Gujarati');
});
