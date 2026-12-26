// Round 9527 (w2): on a Hindi page a card answers to its Hindi title and to the English it was translated from.
//
// Round 9526 made every card findable by the title the page draws, but on a Hindi page that title is Devanagari, and
// the rows the new index added carried no English at all - round 9220 had fixed exactly that for headings, and the
// same bug arrived one language over. Measured before this round, on a Hindi page: "Favourites duel", "Handout
// options", "Trends", "Goals" and "Subtitle workbench" each returned no rows while the cards sat on screen.
//
// The English is not typed by hand here: it is the key the card's own translation came from, and the page turns a
// drawn string back into it through the same TR_MSG table the translation came out of.
const assert = require('node:assert/strict');

const CASES = [
  ['Favourites duel', 'duelCard'],
  ['Handout options', 'hoOptions263'],
  ['Trends', 'statsSecTrends'],
  ['Goals', 'statsSecGoals'],
  ['Subtitle workbench', 'subtitleEdit262']
];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'hi'; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { document.querySelectorAll('.sec-collapsed').forEach((s) => { const t = s.querySelector('.sec-toggle'); if (t) t.click(); }); });
  await p.waitForTimeout(1500);

  const drawn = await p.evaluate((ids) => {
    const out = {};
    ids.forEach((id) => {
      const d = document.getElementById(id);
      const s = d && d.querySelector(':scope > summary');
      out[id] = s ? (s.textContent || '').replace(/\s+/g, ' ').trim() : '';
    });
    return out;
  }, CASES.map((c) => c[1]));
  CASES.forEach(([en, id]) => {
    assert.ok(/[\u0900-\u097F]/.test(drawn[id]), id + ' is drawn in Hindi on this page ("' + drawn[id] + '")');
  });

  await p.evaluate(() => window.__vpPalette.open());
  await p.waitForTimeout(300);

  const rowsFor = async (q) => {
    await p.locator('#vpPalIn').fill(q);
    await p.waitForTimeout(200);
    return p.evaluate(() => [].slice.call(document.querySelectorAll('.vp-pal-item')).map((r) => (r.getAttribute('aria-label') || '').replace(/ - Pinned$/, '').trim()));
  };

  for (const [en, id] of CASES) {
    const byEnglish = await rowsFor(en);
    assert.ok(byEnglish.indexOf(drawn[id]) >= 0, 'typing "' + en + '" finds the card drawn as "' + drawn[id] + '" (rows: ' + JSON.stringify(byEnglish.slice(0, 3)) + ')');
    const byHindi = await rowsFor(drawn[id]);
    assert.ok(byHindi.indexOf(drawn[id]) >= 0, 'and typing the Hindi title still finds it ("' + drawn[id] + '")');
  }

  assert.deepEqual(errors, []);
  console.log('PASS a card answers to its English title on a Hindi page, and to its Hindi title too');
}).catch((e) => { console.error(e); process.exitCode = 1; });
