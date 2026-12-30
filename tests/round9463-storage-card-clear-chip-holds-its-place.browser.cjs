// Round 9463 (w2): the Manage app storage row was a wrapping flex line, so a name, key and size wider than the
//
// Round 16777 (w2): two things had gone stale here. The library was seeded as a JSON array, and since round 14370 the
// boot treats that as damage: it copies the bytes to vp-corrupt-vp-library.v1 and draws a "Recovered copy" row with its
// own two buttons, which this guard measured as the row's chip. It seeds the shape a library really has now, and it reads
// the row's one button, skipping the recovery rows that carry two of their own, so a row with other controls cannot
// answer for the Clear column. The chip's own label is translated, so it is not the thing to match on.
// card pushed the Clear chip onto a second line at the left. The names differ in length, so a permanent
// destructive chip sat at the right end of some rows and at the left of others - the worst place for a
// wandering target. The row is a grid now: the name over the key and size in a cell that shrinks, and the chip
// in a fixed second column. This holds it in all three languages, whose names are different lengths.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    // the longest name the card can show, plus an unnamed entry, so the widths differ as much as they can
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ t: 'Saved video', u: 'https://example.com/v' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify([{ t: 'a note' }]));
    localStorage.setItem('vp-zzz-unknown.v1', 'x'.repeat(300));
    // Round 9464: entries whose key line is long enough to wrap - their rows are taller, which used to move the
    // chip down the row even after the column was fixed.
    localStorage.setItem('vp-saved-searches.v1', JSON.stringify([{ q: 'lofi', t: 1 }]));
    localStorage.setItem('vp-media-collections349.v1', JSON.stringify({ a: { b: 1 } }));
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
        const rr = r.getBoundingClientRect(), btns = [...r.querySelectorAll('button')]; if (btns.length !== 1) return null; const b = btns[0], br = b.getBoundingClientRect();
        const name = r.querySelector('.label');
        const sz = r.querySelector('.hint'), sr = sz ? sz.getBoundingClientRect() : null;
        return {
          right: Math.round(br.right), topInRow: Math.round(br.top - rr.top), chipH: Math.round(br.height),
          rowH: Math.round(rr.height), inside: br.right <= cr.right + 1 && br.left >= cr.left - 1,
          nameOverflow: name ? name.scrollWidth - name.clientWidth : 0,
          sizeRight: sr ? Math.round(sr.right) : null, sizeTop: sr ? Math.round(sr.top - rr.top) : null,
        };
      }).filter(Boolean);
      return { cardW: Math.round(cr.width), rows };
    });

    assert.ok(m.rows.length >= 5, lang + ': the card has its rows (' + m.rows.length + ')');
    const rights = [...new Set(m.rows.map((r) => r.right))];
    const tops = [...new Set(m.rows.map((r) => r.topInRow))];
    // A row is as tall as its content - a long key wraps to a second line - so the rows are NOT all one height.
    // What has to hold is where the chip sits: the same column and the same distance from the top of its row.
    assert.equal(rights.length, 1, lang + ': every Clear chip ends at the same edge (' + JSON.stringify(rights) + ')');
    assert.equal(tops.length, 1, lang + ': and starts at the same place in its row, even where a long key wraps and the row is taller (' + JSON.stringify(tops) + ')');
    // Round 9465: the size is what this card is for - "the biggest entries, biggest first" - so the numbers
    // read as a column too, not a line that falls below a wrapped key.
    const sizeRights = [...new Set(m.rows.map((r) => r.sizeRight))];
    const sizeTops = [...new Set(m.rows.map((r) => r.sizeTop))];
    assert.equal(sizeRights.length, 1, lang + ': every size ends at the same edge (' + JSON.stringify(sizeRights) + ')');
    assert.equal(sizeTops.length, 1, lang + ': and sits on the same line of its row (' + JSON.stringify(sizeTops) + ')');
    const shortest = Math.min(...m.rows.map((r) => r.chipH));
    assert.ok(shortest >= 44, lang + ': the chip is a 44px target (' + shortest + ')');
    assert.ok(m.rows.every((r) => r.inside), lang + ': every chip stays inside the card at ' + m.cardW + 'px');
    assert.equal(Math.max(...m.rows.map((r) => r.nameOverflow)), 0, lang + ': no name spills out of its cell');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the Clear chip holds its place on every storage row, in English, Hindi and Gujarati');
}).catch((e) => { console.error(e); process.exitCode = 1; });
