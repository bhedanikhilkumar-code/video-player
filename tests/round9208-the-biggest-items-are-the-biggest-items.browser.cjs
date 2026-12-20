// Round 9208: the card's "Biggest items" list is the biggest items.
//
// The heading is a promise about order and about which stores are shown, and the line under the list is a
// promise about the rest ("and N more kinds of saved data"). Both are computed from one measure() and a sort,
// and a sort is the kind of line that is easy to reverse while the card still looks right - five named stores
// with sizes beside them, just not the five largest.
//
// The test seeds eight stores of known size, then asks the card: the five rows are the five largest vp- stores
// this device holds, in descending order, and the line under them counts the ones it is not showing.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const seed = [];
  for (let i = 0; i < 8; i++) seed.push(['vp-size' + (i + 1) + '.v1', 30000 - i * 1000]);
  await p.evaluate((seed) => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'en'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
    seed.forEach(([key, n]) => localStorage.setItem(key, JSON.stringify({ s: 'x'.repeat(n) })));
  }, seed);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(700);

  const card = await p.evaluate(() => {
    const all = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k.indexOf('vp-') !== 0) continue;
      all.push({ k: k, n: k.length + (localStorage.getItem(k) || '').length });
    }
    all.sort((a, b) => b.n - a.n);
    const rows = [...document.querySelectorAll('#storChkPanel .bin-row')].map((r) => ({
      name: r.querySelector('.bin-t').textContent.trim(),
      size: r.lastElementChild.textContent.trim(),
    }));
    const more = document.getElementById('storMore7668');
    return { total: all.length, biggest: all.slice(0, 5).map((x) => x.k), sizes: all.slice(0, 5).map((x) => x.n),
      expected: all.slice(0, 5).map((x) => window.__vpSize9485(x.n)),
      rows: rows, more: more ? more.textContent.replace(/\s+/g, ' ').trim() : null,
      expanded: more ? more.getAttribute('aria-expanded') : null };
  });

  assert.ok(card.total > 5, 'the device holds more stores than the card shows (' + card.total + ')');
  assert.equal(card.rows.length, 5, 'the card shows five rows (' + card.rows.map((r) => r.name).join(' | ') + ')');
  assert.deepEqual(card.rows.map((r) => r.size), card.expected,
    'the five sizes on the card are the five largest stores, in descending order, in the app\'s own size shape');
  // Round 13022 (w3-storage): round 11268 turned the sentence under the list into the card's control - it says how many kinds it is
  // hiding and it opens them - and this guard went on asking for the sentence, so it has been red since. It asks for the
  // control now, and it asks the app for the size shape instead of writing the old formula out again.
  assert.ok(/^Show (\d+ more kinds?|one more kind) of saved data$/.test(card.more || ''),
    'the control under the list says how many kinds it is hiding (' + card.more + ')');
  const shown = card.more === 'Show one more kind of saved data' ? 1 : Number((card.more.match(/(\d+)/) || [])[1]);
  assert.equal(shown, card.total - 5, 'and the count is every store the card is not showing');
  assert.equal(card.expanded, 'false', 'and it starts closed (' + card.expanded + ')');

  await p.evaluate(() => { const b = document.getElementById('storMore7668'); b.scrollIntoView(); b.click(); });
  await p.waitForTimeout(400);
  const opened = await p.evaluate(() => {
    const b = document.getElementById('storMore7668');
    return { rows: document.querySelectorAll('#storChkPanel .bin-row').length,
      label: b ? b.textContent.replace(/\s+/g, ' ').trim() : null,
      expanded: b ? b.getAttribute('aria-expanded') : null };
  });
  assert.equal(opened.rows, card.total, 'pressing it opens every store the card is holding (' + opened.rows + ' of ' + card.total + ')');
  assert.equal(opened.expanded, 'true', 'and it says it is open');
  assert.equal(opened.label, 'Show only the biggest 5', 'and it offers the way back (' + opened.label + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the biggest items are the biggest items, and the rest are counted');
}).catch((e) => { console.error(e); process.exitCode = 1; });
