// Round %NUM% (w31): the storage card names a damaged store's kept-aside copy instead of showing a raw key.
//
// Measured on the base at 390x844: a damaged library (17,526 characters of broken JSON) is copied to
// vp-corrupt-vp-library.v1 before it is reset (round 9388), and the card's biggest row read
// "Other data (vp-corrupt-vp-library.v1) 17 KB" above Settings 3.8 KB - a raw key as the top item, at the moment the
// person opens the card to find out what is using the space and why the library is gone.
//
// The guard seeds a damaged library and a big cue-sheet store, opens the card, and pins what it says: the damaged copy
// has a row in plain words with the store's own name and its real size, no row is a raw vp-corrupt- key, and the cue
// sheets are named too. Then it removes the copies and pins that the damaged row goes with them.
// GUARD-BUDGET: 120 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(800);
    const seed = await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      // a damaged library: a JSON head, a broken tail, about 17 KB - the shape round 9388 keeps aside
      const junk = '{"queue":[],"favs":[' + '{"id":"x","title":"row"},'.repeat(700) + 'BROKEN';
      localStorage.setItem('vp-library.v1', junk);
      // cue sheets for 40 files, big enough to be one of the five rows
      const cues = {};
      for (let i = 0; i < 40; i++) cues['v' + i] = Array.from({ length: 12 }, (_, j) => ({ at: j * 5, note: 'cue ' + i + '-' + j + ' with a note long enough to take space' }));
      localStorage.setItem('vp-ytcues.v1', JSON.stringify(cues));
      return { junk: junk.length, cues: JSON.stringify(cues).length };
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1600);
    const kept = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.indexOf('vp-corrupt-') === 0).map((k) => [k, (localStorage.getItem(k) || '').length]));
    assert.ok(kept.length === 1 && kept[0][0] === 'vp-corrupt-vp-library.v1', 'the damaged library is kept aside: ' + JSON.stringify(kept));
    assert.ok(kept[0][1] > 15000, 'the kept copy holds the bytes: ' + JSON.stringify(kept));

    const rows = () => p.evaluate(() => Array.from(document.querySelectorAll('.bin-row')).map((r) => (r.textContent || '').trim()));
    const rowFor = (list, re) => list.find((x) => re.test(x)) || '';
    const kbOf = (row) => { const m = /([\d.]+)\s*(KB|MB)/.exec(row); return m ? Number(m[1]) * (m[2] === 'MB' ? 1024 : 1) : -1; };

    await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
    await p.waitForTimeout(700);
    const list = await rows();
    const card = await p.evaluate(() => { const e = document.getElementById('storChkPanel'); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]'; });
    assert.match(card, /Used by this app: [\d.]+ [KM]B/, 'the card still measures the app: ' + JSON.stringify(card.slice(0, 200)));
    const damaged = rowFor(list, /Damaged copy:/);
    assert.ok(damaged, 'the kept-aside copy has a row in words, not a raw key: ' + JSON.stringify(list));
    assert.match(damaged, /Damaged copy: Library \(lists and history\)/, 'the row names the store it copied: ' + JSON.stringify(damaged));
    assert.ok(kbOf(damaged) >= 15, 'the row shows the copy\'s real size: ' + JSON.stringify(damaged));
    assert.ok(list.every((r) => !/Other data \(vp-corrupt-/.test(r)), 'no row is a raw vp-corrupt- key: ' + JSON.stringify(list));
    const cues = rowFor(list, /YouTube cue sheets/);
    assert.ok(cues, 'the cue-sheet store is named: ' + JSON.stringify(list));
    assert.ok(list.every((r) => !/Other data \(vp-ytcues\.v1\)/.test(r)), 'the cue-sheet store is not a raw key: ' + JSON.stringify(list));

    // With the copies gone the damaged row goes too, and the card is back to its usual rows.
    await p.evaluate(() => { Object.keys(localStorage).filter((k) => k.indexOf('vp-corrupt-') === 0).forEach((k) => localStorage.removeItem(k)); });
    await p.evaluate(() => document.getElementById('storChkBtn').click());
    await p.waitForTimeout(300);
    await p.evaluate(() => document.getElementById('storChkBtn').click());
    await p.waitForTimeout(600);
    const after = await rows();
    assert.ok(after.every((r) => !/Damaged copy:/.test(r)), 'no damaged row without a kept copy: ' + JSON.stringify(after));
    assert.ok(after.some((r) => /YouTube cue sheets/.test(r)), 'the named cue-sheet row stays: ' + JSON.stringify(after));

    console.log('PASS card-names-a-damaged-store: damaged ' + damaged + ' | rows ' + JSON.stringify(list) + ' | after ' + JSON.stringify(after));
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
