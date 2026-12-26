// Round 13847 (w11): the daily-goal chip said the goal it could not save.
//
// The goal chips set prefs.goalMin, call savePrefs() without reading what it returned, repaint and say "Daily goal set: 60
// min". With the store refusing, the toast claims 60 while the store keeps 0, the chip paints Off, and a reload shows 0 -
// so the app says two contradictory things at once. This guard drives the real chips in both states.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot(); await p.waitForTimeout(900);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
      // the chips live in a collapsed card; open its hidden ancestors so the guard clicks what a person can see
      await p.evaluate(() => { let el = document.getElementById('goalChips'); while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; } });
      await p.waitForTimeout(100);
    };
    const click = (v) => p.evaluate((val) => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const b = document.querySelector('#goalChips button[data-v="' + val + '"]');
      if (!b || b.offsetParent === null) return 'not visible';
      b.click();
      return 'clicked ' + (b.textContent || '').trim();
    }, v);
    const read = () => p.evaluate(() => ({
      goalMin: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').goalMin,
      active: Array.from(document.querySelectorAll('#goalChips button')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.v),
      notes: (window.__n || []).slice(),
    }));

    // passing case: the goal is saved, claimed and painted
    await fresh();
    assert.equal(await click(60), 'clicked 60 min');
    await p.waitForTimeout(900);
    const ok = await read();
    assert.equal(ok.goalMin, 60, 'with storage working the goal is saved: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Daily goal set: 60 min/.test(n)), 'the sentence is said when it saved: ' + JSON.stringify(ok.notes));

    // refused case: no claim the store did not keep
    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    assert.equal(await click(60), 'clicked 60 min');
    await p.waitForTimeout(1200);
    const bad = await read();
    assert.notEqual(bad.goalMin, 60, 'the store keeps its old goal: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Daily goal set: 60 min/.test(n)), 'no sentence may claim a goal the store refused; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
    assert.deepEqual(bad.active, ['0'], 'the chip painted active is the goal the store holds; chips: ' + JSON.stringify(bad.active));
  });
  console.log('round13847: the goal chip does not claim a goal the store refused');
})().catch((e) => { console.error('round13847 FAIL: ' + (e && e.message)); process.exit(1); });
