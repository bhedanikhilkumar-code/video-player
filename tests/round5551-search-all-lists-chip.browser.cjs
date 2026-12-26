// With a scope picked, a query whose only match sat in another list ended at "Nothing
// matches. Try another word." - the word was right and the scope was the reason. In that
// dead end a "Search all lists" chip now offers the way out: it clears the scope so the
// real match shows. It stays out of the way when the scope is already All, or when the box
// is empty. Round 5551.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [mk('aaaaaaaaaa1', 'Alpha one', 10)], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('ffffffffff1', 'Zebra parked', 30)]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  const state = () => p.evaluate(() => {
    const b = document.getElementById('libSearchAllBtn5551');
    const arch = document.getElementById('archList388');
    return {
      chip: b ? { shown: !b.hidden && getComputedStyle(b).display !== 'none', text: b.textContent.trim(), h: b.offsetHeight, sw: b.scrollWidth, cw: b.clientWidth } : null,
      msg: document.getElementById('libSearchMsg').textContent.trim(),
      scope: (document.querySelector('#libScope button.active') || {}).getAttribute ? document.querySelector('#libScope button.active').getAttribute('data-scope') : null,
      archRows: arch && getComputedStyle(arch).display !== 'none'
        ? [...arch.children].filter(li => li.style.display !== 'none' && !li.querySelector('.lib-empty')).length : 0
    };
  });
  const scope = async (s) => { await p.evaluate((v) => document.querySelector('#libScope button[data-scope="' + v + '"]').click(), s); await p.waitForTimeout(300); };
  const type = async (v) => { await p.fill('#libSearch', v); await p.waitForTimeout(350); };

  // 1. the dead end: scope Queue, only an archived match
  await scope('queue');
  await type('zebra');
  const dead = await state();
  // Round 8437: the line names the scope now (rounds 8431 and 8432), which is the same dead end this
  // chip is about - the word matches, the scope hides it - so the expected sentence follows the line.
  assert.equal(dead.msg, 'Nothing in this list. Use Search all lists to find the matches.', 'the queue really has no match (' + dead.msg + ')');
  assert.ok(dead.chip, 'the chip exists');
  assert.ok(dead.chip.shown, 'the way-out chip appears in the dead end');
  assert.equal(dead.chip.text, 'Search all lists', 'and it says what it does (' + dead.chip.text + ')');

  // 2. tapping it clears the scope and shows the real match
  await p.evaluate(() => document.getElementById('libSearchAllBtn5551').click());
  await p.waitForTimeout(450);
  const after = await state();
  assert.equal(after.scope, 'all', 'the tap clears the scope to All (' + after.scope + ')');
  assert.match(after.msg, /Archived 1/, 'and the archived match is counted (' + after.msg + ')');
  assert.equal(after.archRows, 1, 'the archived row is on screen');
  assert.ok(!after.chip.shown, 'the chip goes away once there is something to show');

  // 3. never shown when the scope is already All
  await type('zzzqqq');
  const allNoMatch = await state();
  assert.equal(allNoMatch.msg, 'Nothing matches. Try another word.', 'no match under All either');
  assert.ok(!allNoMatch.chip.shown, 'the chip stays hidden when the scope is already All');

  // 4. never shown with an empty box
  await scope('queue');
  await type('');
  const empty = await state();
  assert.ok(!empty.chip.shown, 'the chip stays hidden with an empty search box');

  // 5. 320px, all three languages: one line, nothing clipped
  await p.setViewportSize({ width: 320, height: 640 });
  await p.waitForTimeout(200);
  await type('zebra');
  const langs = [];
  for (let i = 0; i < 3; i++) {
    const st = await state();
    // a chip on one line matches the height of a plain chip beside it; a wrapped label is taller
    const lineHeight = await p.evaluate(() => {
      const ref = document.getElementById('libNotesBtn');
      return ref ? ref.offsetHeight : 0;
    });
    const lang = await p.evaluate(() => document.documentElement.lang);
    langs.push({ lang, text: st.chip.text, shown: st.chip.shown, h: st.chip.h, lineHeight, clipped: st.chip.sw > st.chip.cw + 1 });
    if (i === 0) await p.screenshot({ path: '/downloads/w5-chip-320-' + lang + '.png' });
    if (i < 2) {
      const was = st.chip.text;
      await p.evaluate(() => document.getElementById('langBtn').click());
      // the language pass is deferred, so wait for the chip to take its new label
      for (let k = 0; k < 20; k++) {
        await p.waitForTimeout(200);
        const now = await p.evaluate(() => document.getElementById('libSearchAllBtn5551').textContent.trim());
        if (now !== was) break;
      }
    }
  }
  langs.forEach(l => {
    assert.ok(l.shown, 'the chip is on screen at 320px in ' + l.lang);
    assert.ok(l.text.length > 3, 'and it has its label in ' + l.lang + ' (' + l.text + ')');
    assert.ok(l.lineHeight > 0, 'a plain chip to compare heights with is on screen');
    assert.ok(l.h <= l.lineHeight + 1, 'the label stays on one line at 320px in ' + l.lang + ' (height ' + l.h + ' vs a plain chip ' + l.lineHeight + ')');
    assert.ok(!l.clipped, 'and nothing is cut off at 320px in ' + l.lang);
  });
  assert.equal(new Set(langs.map(l => l.text)).size, 3, 'each language has its own label (' + langs.map(l => l.lang + ':' + l.text).join(' | ') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the dead-end chip offers "Search all lists" and clears the scope');
});
