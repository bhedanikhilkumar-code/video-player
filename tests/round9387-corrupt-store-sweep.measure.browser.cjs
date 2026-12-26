// Round 9387: a corrupted store, one key at a time. Every store the app reads can hold something it did not write - an
// older version's shape, a half-written value, a value someone edited, a quota-truncated string. For each store a
// person's data lives in, this writes four kinds of damage and reads three things: does the app boot, does it say
// anything, and does the store end up usable again (recovery), rather than the feature staying broken for the session.
const STORES = (process.env.VP_STORES || 'vp-library.v1,vp-prefs.v1').split(',').filter(Boolean);
const DAMAGE = {
  'invalid-json': '{broken',
  'wrong-type-string': JSON.stringify('not an object'),
  'wrong-type-array': JSON.stringify([1, 2, 3]),
  'null': 'null',
  'oversized': JSON.stringify({ k: 'x'.repeat(300000) })
};
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const rows = [];
  await boot();
  for (const store of STORES) {
    for (const kind of Object.keys(DAMAGE)) {
      const errors = [];
      const onErr = (e) => errors.push(String(e && e.message || e).slice(0, 80));
      p.on('pageerror', onErr);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
      await p.evaluate(([s, v]) => { try { localStorage.setItem(s, v); } catch (e) { window.__setFailed = String(e).slice(0, 60); } }, [store, DAMAGE[kind]]);
      await p.reload();
      const booted = await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 25000 }).then(() => true).catch(() => false);
      await p.waitForTimeout(900);
      const said = await p.evaluate(() => {
        const el = document.getElementById('vpToast');
        const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
        const err = document.getElementById('vpErrBox') || document.querySelector('.vp-err');
        return (t + ' ' + (err ? err.textContent : '')).trim().slice(0, 90);
      });
      const surfaces = await p.evaluate(() => ({
        ids: document.querySelectorAll('[id]').length,
        cards: document.querySelectorAll('.card, details').length,
        list: document.querySelectorAll('#lhHist li, #lpRecsList505 li, #libList li, .pl-item').length
      }));
      // recovery: the app can still write to that store, and the value it leaves behind is readable JSON
      const recovered = await p.evaluate((s) => {
        try {
          const before = localStorage.getItem(s);
          window.toast && window.toast('recovery probe', 600);
          const after = localStorage.getItem(s);
          let parseOk = true;
          try { JSON.parse(after || 'null'); } catch (e) { parseOk = false; }
          return { same: before === after, parseOk: parseOk, len: (after || '').length };
        } catch (e) { return { same: null, parseOk: false, len: -1, err: String(e).slice(0, 50) }; }
      }, store);
      rows.push({ store: store, kind: kind, booted: booted, errors: errors.length, firstError: errors[0] || '', said: said, surfaces: surfaces, recovered: recovered });
      p.off('pageerror', onErr);
    }
  }
  const bad = rows.filter(r => !r.booted || r.errors > 0 || r.surfaces.ids < 1000);
  console.log('CORRUPT-SWEEP rows=' + rows.length + ' bad=' + bad.length);
  console.log('CORRUPT-BAD ' + JSON.stringify(bad));
  console.log('CORRUPT-RECOVERY ' + JSON.stringify(rows.map(r => r.store.replace('vp-', '').replace('.v1', '') + '/' + r.kind + '=' + (r.recovered.parseOk ? 'valid' : 'INVALID') + (r.recovered.same ? '(untouched)' : ''))));
  const quiet = rows.filter(r => r.booted && r.errors === 0 && !r.said);
  console.log('CORRUPT-SILENT ' + JSON.stringify(quiet.map(r => r.store + '/' + r.kind)));
  process.exit(0);
}).catch(e => { console.error(e); process.exitCode = 1; });
