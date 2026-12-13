// Round 9463 (w2): the Manage app storage row was a wrapping flex line, so a name, key and size wider than the
// card pushed the Clear chip onto a second line at the left. The names differ in length, so a permanent
// destructive chip sat at the right end of some rows and at the left of others - the worst place for a
// wandering target. The row is a grid now: the name over the key and size in a cell that shrinks, and the chip
// in a fixed second column. This holds it in all three languages, whose names are different lengths.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    // the longest name the card can show, plus an unnamed entry, so the widths differ as much as they can
    localStorage.setItem('vp-library.v1', JSON.stringify([{ t: 'Saved video', u: 'https://example.com/v' }]));
    localStorage.setItem('vp-notes.v1', JSON.stringify([{ t: 'a note' }]));
    localStorage.setItem('vp-zzz-unknown.v1', 'x'.repeat(300));
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = 'en'; s.langPick360 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });

  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d && !d.open) d.open = true; d.scrollIntoView(); });
    await p.waitForTimeout(500);

    const m = await p.evaluate(() => {
      const card = document.getElementById('storageCard298');
      const cr = card.getBoundingClientRect();
      const rows = [...document.querySelectorAll('#storageRows298 .row')].map((r) => {
        const rr = r.getBoundingClientRect(), b = r.querySelector('button'), br = b.getBoundingClientRect();
        const name = r.querySelector('.label');
        return {
          right: Math.round(br.right), topInRow: Math.round(br.top - rr.top), chipH: Math.round(br.height),
          rowH: Math.round(rr.height), inside: br.right <= cr.right + 1 && br.left >= cr.left - 1,
          nameOverflow: name ? name.scrollWidth - name.clientWidth : 0,
        };
      });
      return { cardW: Math.round(cr.width), rows };
    });

    assert.ok(m.rows.length >= 5, lang + ': the card has its rows (' + m.rows.length + ')');
    const rights = [...new Set(m.rows.map((r) => r.right))];
    const tops = [...new Set(m.rows.map((r) => r.topInRow))];
    const heights = [...new Set(m.rows.map((r) => r.rowH))];
    assert.equal(rights.length, 1, lang + ': every Clear chip ends at the same edge (' + JSON.stringify(rights) + ')');
    assert.equal(tops.length, 1, lang + ': and starts at the same place in its row (' + JSON.stringify(tops) + ')');
    assert.equal(heights.length, 1, lang + ': the rows are the same height (' + JSON.stringify(heights) + ')');
    const shortest = Math.min(...m.rows.map((r) => r.chipH));
    assert.ok(shortest >= 44, lang + ': the chip is a 44px target (' + shortest + ')');
    assert.ok(m.rows.every((r) => r.inside), lang + ': every chip stays inside the card at ' + m.cardW + 'px');
    assert.equal(Math.max(...m.rows.map((r) => r.nameOverflow)), 0, lang + ': no name spills out of its cell');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the Clear chip holds its place on every storage row, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
