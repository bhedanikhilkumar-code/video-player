// Round %NUM% (w29): the Storage check names an unknown store and keeps its raw key out of the label.
//
// Measured on the base with an invented store (vp-zzz.v1, 30,000 characters) and a damaged copy of an unknown store:
//   "Other data (vp-zzz.v1) 29 KB"   <- a raw key as the row's name, top of the card
// A person opens this card to find out what is using the space; a store key is jargon. The guard pins, with the hidden
// rows opened so every store is on screen: no row's visible label carries a "vp-" key, the key is still on the row as its
// title and data-store, and the sizes and the total are unchanged.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lang-offer.v1', '1');
      // an unknown store big enough to sit at the top of the card, and a damaged copy of another unknown store
      localStorage.setItem('vp-zzz.v1', 'z'.repeat(30000));
      localStorage.setItem('vp-corrupt-vp-qqq.v1', 'q'.repeat(20000));
      localStorage.setItem('vp-notes.v1', JSON.stringify({ aaaaaaaaaaa: 'n'.repeat(5000) }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1800);

    await p.evaluate(() => {
      const b = document.getElementById('storChkBtn');
      if (!b) throw new Error('no Storage check chip');
      b.click();
    });
    await p.waitForTimeout(900);
    // open the hidden rows so every store is on screen
    await p.evaluate(() => {
      const more = document.getElementById('storMore7668');
      if (more && more.getAttribute('aria-expanded') !== 'true') more.click();
    });
    await p.waitForTimeout(700);

    const rows = await p.evaluate(() => {
      const panel = document.getElementById('storChkPanel');
      if (!panel) return null;
      return Array.from(panel.querySelectorAll('.row.bin-row')).map((r) => {
        const a = r.querySelector('.bin-t');
        const size = Array.from(r.querySelectorAll('.hint')).find((x) => x !== a);
        return {
          label: a ? (a.textContent || '').trim() : '',
          title: a ? (a.getAttribute('title') || '') : '',
          store: a ? (a.getAttribute('data-store') || '') : '',
          size: size ? (size.textContent || '').trim() : '',
        };
      });
    });
    assert.ok(rows && rows.length >= 3, 'the card lists the seeded stores: ' + JSON.stringify(rows));

    for (const r of rows) {
      assert.ok(!/vp-/.test(r.label), 'no row label carries a raw key: ' + JSON.stringify(r));
      assert.ok(!/\(/.test(r.label), 'no row label carries a key in brackets: ' + JSON.stringify(r));
    }
    const zzz = rows.find((r) => r.title === 'vp-zzz.v1');
    assert.ok(zzz, 'the unknown store is listed with its key on the row, not in the label: ' + JSON.stringify(rows));
    assert.equal(zzz.label, 'Other saved data', 'the unknown store reads as words: ' + JSON.stringify(zzz));
    assert.equal(zzz.size, '29 KB', 'its size is unchanged: ' + JSON.stringify(zzz));
    assert.equal(zzz.store, 'vp-zzz.v1', 'the key is on the row for a support answer: ' + JSON.stringify(zzz));

    const corrupt = rows.find((r) => r.title === 'vp-corrupt-vp-qqq.v1');
    assert.ok(corrupt, 'the damaged copy is listed with its key on the row: ' + JSON.stringify(rows));
    assert.ok(!/vp-/.test(corrupt.label), 'the damaged copy names no raw key in its label: ' + JSON.stringify(corrupt));
    assert.ok(/^Damaged copy:/.test(corrupt.label), 'it still says it is a damaged copy: ' + JSON.stringify(corrupt));

    const total = await p.evaluate(() => {
      const s = document.getElementById('storChkSay');
      return s ? (s.textContent || '').trim() : '';
    });
    assert.match(total, /Used by this app: [0-9]+ KB \([0-9]+%\) of about 5 MB/, 'the total still counts every store: ' + total);
    const kb = parseInt((total.match(/Used by this app: ([0-9]+) KB/) || [0, '0'])[1], 10);
    assert.ok(kb >= 50, 'the total is still the whole device (the three seeded stores are about 54 KB): ' + total);

    console.log('PASS storage-check-names-stores: every row reads as words, no raw vp- key in a label, the key stays on the row as its title, and the sizes and total are unchanged');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
