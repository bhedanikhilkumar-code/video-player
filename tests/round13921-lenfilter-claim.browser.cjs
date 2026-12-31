// Round 13921 (w11): the queue length filter said it was updated when the store refused it.
//
// The length-filter chip writes prefs.skipLong268, calls savePrefs() without reading the result, repaints and says "Length
// filter updated." savePrefs() puts prefs back to what the store holds when it refuses, so the chip repaints the OLD choice
// and the sentence claims an update that did not happen. Toasts queue behind a showing one, so this guard waits for the
// sentence instead of sleeping: measured on the base, the claim arrives 7.3 s after the click, behind the refusal note.
// GUARD-BUDGET: 150 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot(); await p.waitForTimeout(900);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', skipLong268: 0 })); });
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1600);
    };
    const quiet = async () => { await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !t || !t.classList.contains('show'); }, null, { timeout: 30000 }).catch((e) => { throw new Error('round13921-lenfilter-claim: a toast never cleared within its timeout - every step of this guard starts from a quiet toast, so a timeout here is the finding, not a slow box: ' + e.message); }); };
    const click = () => p.evaluate(() => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const row = document.getElementById('lenLong268');
      if (!row) return 'no length-filter row';
      let el = row; while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; }
      const b = Array.from(row.querySelectorAll('button.chip')).find((x) => x.dataset.value === '60');
      if (!b || b.offsetParent === null) return 'no 60 min chip';
      b.click();
      return 'clicked ' + (b.textContent || '').trim();
    });
    const read = () => p.evaluate(() => ({
      skip: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').skipLong268,
      pressed: Array.from(document.querySelectorAll('#lenLong268 button.chip')).filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.value),
      notes: (window.__n || []).slice(),
    }));

    // passing case
    await fresh();
    await quiet();
    const clicked = await click();
    assert.match(clicked, /^clicked /, 'the length-filter chip is on the page: ' + clicked);
    await p.waitForFunction(() => (window.__n || []).some((n) => /Length filter updated/.test(n)), null, { timeout: 30000 }).catch((e) => { throw new Error('round13921-lenfilter-claim: the note "Length filter updated" never appeared within its timeout - the state this guard reads below is that note, so a timeout here is the finding, not a slow box: ' + e.message); });
    const ok = await read();
    assert.equal(ok.skip, 60, 'with storage working the filter is saved: ' + JSON.stringify(ok));
    assert.deepEqual(ok.pressed, ['60'], 'the chip paints the saved choice: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Length filter updated/.test(n)), 'the sentence is said when it saved: ' + JSON.stringify(ok.notes));

    // refused case
    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    await quiet();
    const refused = await click();
    assert.match(refused, /^clicked /, refused);
    await p.waitForFunction(() => (window.__n || []).some((n) => /Could not save: browser storage is full or blocked/.test(n)), null, { timeout: 15000 }).catch((e) => { throw new Error('round13921-lenfilter-claim: the note "Could not save: browser storage is full or blocked" never appeared within its timeout - the state this guard reads below is that note, so a timeout here is the finding, not a slow box: ' + e.message); });
    // a queued sentence arrives behind the refusal note, so give the queue time to drain
    await p.waitForTimeout(9000);
    const bad = await read();
    assert.equal(bad.skip, 0, 'the store keeps its own filter: ' + JSON.stringify(bad));
    assert.deepEqual(bad.pressed, ['0'], 'the chip paints the filter the store holds: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Length filter updated/.test(n)), 'no sentence may claim the filter was updated when it was not; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
  });
  console.log('round13921: the length filter does not claim an update the store refused');
})().catch((e) => { console.error('round13921 FAIL: ' + (e && e.message)); process.exit(1); });
