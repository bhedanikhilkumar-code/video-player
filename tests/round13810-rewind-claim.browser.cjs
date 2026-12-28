// Round 13810 (w11): the rewind chip says the setting it could not save.
//
// The Rewind-on-resume chips set cur, write vp-rewback.v1 inside a try/catch with an empty catch, and then say "Rewind on
// resume: 30s" and paint the chip active whatever happened. With the store refusing, the person is told a setting that a
// reload takes away. This guard drives the real chips: the passing case proves the marker, the refused case proves the claim.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot(); await p.waitForTimeout(1000);
      await p.evaluate(() => { localStorage.clear(); const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
      // The rewind chips live in the player's controls panel, which the app itself unhides the moment a video is open
      // (the load path sets controls.hidden = false). Nothing is open in this harness, so the guard puts the panel in
      // that same state and then clicks the app's own chip; the handler under test is untouched.
      await p.evaluate(() => { const c = document.getElementById('controls'); if (c) c.hidden = false; });
      await p.waitForTimeout(150);
    };
    const clickChip = (v) => p.evaluate((val) => {
      const b = document.querySelector('#rewBackChips279 button[data-v="' + val + '"]');
      if (!b || b.offsetParent === null) return 'not visible';
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim()); }).observe(t, { childList: true, characterData: true, subtree: true });
      b.click();
      return 'clicked ' + val + 's';
    }, v);
    const read = () => p.evaluate(() => {
      const chips = Array.from(document.querySelectorAll('#rewBackChips279 button')).map((b) => ({ v: b.dataset.v, pressed: b.getAttribute('aria-pressed'), text: (b.textContent || '').trim() }));
      return { store: localStorage.getItem('vp-rewback.v1'), chips, notes: (window.__n || []).slice() };
    });

    // passing case: the store keeps 30 and the chip says so
    await fresh();
    console.log('pass click: ' + await clickChip(30));
    await p.waitForTimeout(700);
    const ok = await read();
    assert.equal(ok.store, '30', 'with storage working the store keeps 30: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Rewind on resume: 30s/.test(n)), 'the sentence is said when it saved: ' + JSON.stringify(ok.notes));

    // refused case: nothing is claimed and nothing is painted active that the store does not hold
    await fresh();
    const before = await read();
    assert.equal(before.store, null, 'a clean page holds no rewind setting: ' + JSON.stringify(before));
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    console.log('refuse click: ' + await clickChip(30));
    await p.waitForTimeout(1200);
    const bad = await read();
    assert.equal(bad.store, null, 'the store keeps nothing: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Rewind on resume: 30s/.test(n)), 'no sentence may claim a setting the store refused; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
    const active = bad.chips.filter((c) => c.pressed === 'true').map((c) => c.v);
    assert.deepEqual(active, ['10'], 'the chip painted active is the value the store holds, not the one it refused; chips: ' + JSON.stringify(bad.chips));
  });
  console.log('round13810: the rewind chip does not claim a setting the store refused');
})().catch((e) => { console.error('round13810 FAIL: ' + (e && e.message)); process.exit(1); });
