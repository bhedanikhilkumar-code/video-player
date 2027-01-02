// Round 17622 (lane w30): a restored list is not announced as cleared two seconds later.
//
// Measured on main (bundle app-1.b406a06bcc.js): clearing a list paints "<list> cleared · N videos - press Alt+Z to undo."
// with an Undo chip; pressing that list's Restore chip brings the rows back and takes the chip away, and the line reads
// "<list> restored · N videos" for about two seconds - then the clear note comes back on the line with no undo chip on it.
// Read from a stack on the paint: the clear note is painted by toastUndo, the restore note by restoreApply9378, and the clear
// note returns from toastNext9263 (via hideToast3449) because the undo-offer machinery queued it when the restore note took
// the line. Measured the same way on all four lists:
//   history      "History restored · 4 videos"           -> "History cleared · 4 videos - press Alt+Z to undo."
//   queue        "Queue restored · 4 videos"             -> "Queue cleared · 4 videos - press Alt+Z to undo."
//   favourites   "Favourites restored · 4 videos"        -> "Favourites cleared · 4 videos - press Alt+Z to undo."
//   watch later  "Watch later list restored · 4 videos"  -> "Watch later list cleared · 4 videos - press Alt+Z to undo."
//
// The guard holds, for each list: the clear says it cleared and carries its undo chip (case c - the fix cannot pass by
// silencing the clear note); then, after the restore, the line never says that list was cleared for four seconds and never
// carries an undo chip (cases a and b). English runs all four lists; Hindi runs the history list, where the same words come
// from the language pack.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

const LISTS = {
  hist: { clearId: 'clearHistBtn', rows: '#histList li.lib-item', cleared: 'History cleared', restored: 'History restored' },
  queue: { clearId: 'clearQueueBtn', rows: '#queueList li.lib-item', cleared: 'Queue cleared', restored: 'Queue restored' },
  favs: { clearId: 'favClearBtn', rows: '#favList li.lib-item', cleared: 'Favourites cleared', restored: 'Favourites restored' },
  later: { clearId: 'laterClearBtn', rows: '#laterList li.lib-item', cleared: 'Watch later list cleared', restored: 'Watch later list restored' },
};

const seed = (p, lang) => p.evaluate((lang) => {
  localStorage.clear();
  localStorage.setItem('vp-tour.v1', '1');
  localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang, lowFxHinted: true, langPick360: true, histCap395: 20 }));
  const mk = (n, pre) => { const a = []; for (let i = 0; i < n; i++) a.push({ id: (pre + i.toString(36) + 'abcdefghijklmnop').slice(0, 11), title: 'Video ' + i, ts: Date.now() - i * 60000, t: 0, dur: 600, done: i % 3 === 0 }); return a; };
  localStorage.setItem('vp-library.v1', JSON.stringify({ queue: mk(4, 'q'), favs: mk(4, 'f'), later: mk(4, 'l'), hist: mk(4, 'h') }));
}, lang);

const toast = (p) => p.evaluate(() => {
  const el = document.getElementById('vpToast');
  if (!el) return { text: '', undo: 0 };
  return { text: (el.textContent || '').replace(/\s+/g, ' ').trim(), undo: el.querySelectorAll('.vp-undo').length };
});

const run = (lang, keys) => async ({ p, boot }) => {
  await seed(p, lang);
  await boot();
  await p.waitForTimeout(2000);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(700);
  const words = await p.evaluate((list) => {
    const T = window.T || ((x) => x);
    const out = {};
    Object.keys(list).forEach((k) => { out[k] = { cleared: T(list[k].cleared), restored: T(list[k].restored) }; });
    return out;
  }, LISTS);

  for (const key of keys) {
    const spec = LISTS[key], w = words[key];
    const before = await p.evaluate((sel) => document.querySelectorAll(sel).length, spec.rows);
    assert.ok(before >= 4, 'premise: ' + key + ' starts with its rows: ' + before);

    // clear it
    const pressed = await p.evaluate((id) => { const b = document.getElementById(id); if (!b) return false; b.click(); return true; }, spec.clearId);
    assert.ok(pressed, 'premise: the clear control for ' + key + ' is on the page: ' + spec.clearId);
    await p.waitForTimeout(900);
    const confirmed = await p.evaluate(() => {
      const card = document.querySelector('.vp-ask-card') || document.getElementById('vpAskBg');
      if (!card) return false;
      const pick = [...card.querySelectorAll('button')].find((b) => /^(Clear|हटाएं|हटाएँ|સાફ)/i.test((b.textContent || '').trim()));
      if (!pick) return false;
      pick.click();
      return true;
    });
    assert.ok(confirmed, 'premise: the clear for ' + key + ' was confirmed in its own dialog');
    await p.waitForTimeout(2500);
    const emptied = await p.evaluate((sel) => document.querySelectorAll(sel).length, spec.rows);
    assert.strictEqual(emptied, 0, 'premise: the clear emptied ' + key + ': ' + emptied);

    // (c) the clear itself still says it cleared and still offers its undo
    const cleared = await toast(p);
    assert.ok(cleared.text.indexOf(w.cleared) === 0, key + ': the clear no longer says "' + w.cleared + '": ' + JSON.stringify(cleared));
    assert.ok(cleared.undo > 0, key + ': the clear no longer offers its undo chip: ' + JSON.stringify(cleared));

    // (a) and (b) press the restore chip and read the line for four seconds
    const chip = await p.evaluate((k) => { const c = document.querySelector('[data-restore9378="' + k + '"]'); if (!c) return false; c.click(); return true; }, key);
    assert.ok(chip, 'premise: ' + key + ' offered a restore chip');
    const samples = [];
    for (let i = 0; i < 9; i++) { await p.waitForTimeout(450); samples.push(await toast(p)); }
    const back = await p.evaluate((sel) => document.querySelectorAll(sel).length, spec.rows);
    assert.strictEqual(back, 4, 'premise: the restore brought the four rows back in ' + key + ': ' + back);
    const lied = samples.filter((s) => s.text.indexOf(w.cleared) >= 0);
    assert.strictEqual(lied.length, 0, key + ': the line says the list was cleared after it was restored: '
      + JSON.stringify(lied[0] || null) + ' (samples: ' + JSON.stringify(samples.map((s) => s.text)) + ')');
    assert.ok(samples.some((s) => s.text.indexOf(w.restored) >= 0), key + ': the restore never said what it did: ' + JSON.stringify(samples.map((s) => s.text)));
    const undo = samples.filter((s) => s.undo > 0);
    assert.strictEqual(undo.length, 0, key + ': an undo chip appeared although nothing was cleared: ' + JSON.stringify(undo[0] || null));
    console.log('GREEN ' + lang + ' ' + key + ': clear says "' + w.cleared + '" with its chip, restore says "' + w.restored
      + '" and the cleared line never comes back | ' + JSON.stringify(samples.map((s) => s.text)));
  }
};

(async () => {
  await harness(run('en', ['hist', 'queue', 'favs', 'later']));
  await harness(run('hi', ['hist']));
})().catch((e) => { console.error('HARNESS-FAIL', e && e.message); process.exit(1); });
