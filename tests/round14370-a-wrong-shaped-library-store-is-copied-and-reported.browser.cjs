// GUARD-BUDGET: 240 s
// A saved library that parses as JSON but is the wrong shape used to be read as "nothing saved yet": the app opened with an
// empty queue, favourites and history, and said nothing - while a store that does not parse at all kept a copy and told the
// person. Measured with vp-library.v1 set to "just a string": boots, no toast, the store left as it was, the library empty.
// The boot read now applies the same rule the save path already had: keep the bytes under vp-corrupt-<key>, say it once,
// carry on with an empty map. This guard holds both halves: the damaged shape is reported and copied, and a good store is
// still read without a word.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const bootWith = async (libRaw) => {
    await p.evaluate((v) => {
      localStorage.clear();
      localStorage.setItem('vp-probe-sentinel', 'keep');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'auto' }));
      if (v !== null) localStorage.setItem('vp-library.v1', v);
    }, libRaw);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    // The boot raises its own tips, so the library notice has to be waited for rather than read once.
    let toastText = '';
    for (let i = 0; i < 14; i++) {
      await p.waitForTimeout(600);
      toastText = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
      if (/librar/i.test(toastText)) break;
    }
    return p.evaluate((seen) => {
      const t = document.getElementById('vpToast');
      return {
        toast: /librar/i.test(seen) ? seen : (t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''),
        copy: localStorage.getItem('vp-corrupt-vp-library.v1'),
        lib: localStorage.getItem('vp-library.v1'),
        sentinel: localStorage.getItem('vp-probe-sentinel'),
      };
    }, toastText);
  };

  await boot();

  // 1. A string where the library object should be.
  const asString = await bootWith('"just a string"');
  assert.ok(/librar/i.test(asString.toast) || asString.copy !== null,
    'a library store of the wrong shape is treated as damage at boot, not read as an empty library - got ' + JSON.stringify({ toast: asString.toast.slice(0, 60), copy: asString.copy }));
  assert.equal(asString.copy, '"just a string"', 'the unreadable bytes are kept under vp-corrupt-vp-library.v1, got ' + JSON.stringify(asString.copy));
  assert.equal(asString.sentinel, 'keep', 'the rest of the device storage is untouched');
  const startedEmpty = await p.evaluate(() => {
    let lib = null;
    try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); } catch (e) { return false; }
    if (!lib) return true;
    return ['queue', 'favs', 'later', 'hist'].every((f) => Array.isArray(lib[f]) ? lib[f].length === 0 : true);
  });
  assert.ok(startedEmpty, 'the app starts from an empty library map rather than the unreadable value');
  // The notice is a one-off: the same session, reloaded once more, must not say it again.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  /* Round 17222 (w3-storage): this slept 2.5 s and read the note once, so a notice that was shown again and expired inside
     that window passed as "said once" - the guard was weakest exactly where it was checking a silence. It samples the
     note across the same window now and fails if it ever names the library. */
  const saidAgain = [];
  for (let i = 0; i < 10; i++) {
    const seen = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '') : ''; });
    if (seen) saidAgain.push(seen.replace(/\s+/g, ' ').trim());
    await p.waitForTimeout(250);
  }
  assert.ok(!saidAgain.some((t) => /librar/i.test(t)), 'the notice is said once, not on every load, saw ' + JSON.stringify(saidAgain.slice(0, 3)));

  // 2. An object with the wrong types inside.
  const wrongTypes = await bootWith('{"queue":"not an array","fav":null}');
  assert.ok(/librar/i.test(wrongTypes.toast) || wrongTypes.copy !== null, 'the wrong-typed store is treated as damage too, got ' + JSON.stringify({ toast: wrongTypes.toast.slice(0, 60), copy: wrongTypes.copy }));
  assert.equal(wrongTypes.copy, '{"queue":"not an array","fav":null}', 'and its bytes are kept, got ' + JSON.stringify(wrongTypes.copy));

  // 3. A good store is still read without a word.
  const good = JSON.stringify({ queue: [{ id: 'abc123abc12', title: 'Saved video' }], favs: [], later: [], hist: [] });
  const healthy = await bootWith(good);
  assert.ok(!/librar/i.test(healthy.toast), 'a readable library store raises no notice, got ' + JSON.stringify(healthy.toast));
  assert.equal(healthy.copy, null, 'and nothing is copied for it');
  // Round 17271 (w11): this counted '#queueList li', and the empty state draws li elements too. Measured with the app
  // mutated so the queue is provably empty, the line still read 2 rows and passed - and its own seed used id 'abc123', which
  // the app drops, so the queue was empty on the clean tree as well. The seed is a real 11-character id now and the line
  // asks for the row itself: one .lib-item and the seeded title on screen, neither of which the empty state can supply.
  const rows = await p.evaluate(() => ({ items: document.querySelectorAll('#queueList .lib-item').length, text: (document.getElementById('queueList') || {}).textContent || '' }));
  assert.ok(rows.items === 1 && /Saved video/.test(rows.text), 'the healthy store is still read into the queue, got ' + JSON.stringify(rows));
  console.log('PASS a wrong-shaped library store is copied and reported at boot; a good one is read without a word');
});
