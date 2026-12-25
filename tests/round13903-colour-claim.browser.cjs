// Round 13903 (w11): the accent dot said "Colour updated" when the store refused it and the page kept the old colour.
//
// The accent dot writes prefs.accent, calls savePrefs() without reading the result, repaints and says "Colour updated".
// savePrefs() puts prefs back to what the store holds when it refuses, so the repaint draws the old colour and the
// sentence describes a change that never reached the screen: measured, the store kept default, the page carried no
// data-accent, and the note said "Colour updated" beside the refusal. This guard drives the real dots in both states.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    const fresh = async () => {
      await boot(); await p.waitForTimeout(900);
      await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', theme: 'light', accent: 'default' })); });
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1600);
    };
    const click = (val) => p.evaluate((v) => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const dots = Array.from(document.querySelectorAll('.accent-dot'));
      const b = dots.find((d) => d.dataset.value === v);
      if (!b) return 'no dot ' + v;
      let el = b; while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; }
      b.click();
      return 'clicked dot ' + v;
    }, val);
    const read = () => p.evaluate(() => {
      const d = document.documentElement;
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      return { accent: pr.accent, dataAccent: d.getAttribute('data-accent'), teal: d.style.getPropertyValue('--teal'), notes: (window.__n || []).slice() };
    });

    // passing case
    await fresh();
    const clicked = await click('blue');
    assert.match(clicked, /^clicked dot blue$/, 'the blue dot is on the page: ' + clicked);
    await p.waitForFunction(() => (window.__n || []).some((n) => /Colour updated/.test(n)), null, { timeout: 8000 }).catch((e) => { throw new Error('round13903-colour-claim: the note "Colour updated" never appeared within its timeout - the state this guard reads below is that note, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.waitForTimeout(300);
    const ok = await read();
    assert.equal(ok.accent, 'blue', 'with storage working the colour is saved: ' + JSON.stringify(ok));
    assert.equal(ok.dataAccent, 'blue', 'the page wears the colour it saved: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Colour updated/.test(n)), 'the sentence is said when it changed: ' + JSON.stringify(ok.notes));

    // refused case
    await fresh();
    await p.evaluate(() => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; });
    const refused = await click('blue');
    assert.match(refused, /^clicked dot blue$/, refused);
    await p.waitForFunction(() => (window.__n || []).some((n) => /Could not save: browser storage is full or blocked/.test(n)), null, { timeout: 8000 }).catch((e) => { throw new Error('round13903-colour-claim: the note "Could not save: browser storage is full or blocked" never appeared within its timeout - the state this guard reads below is that note, so a timeout here is the finding, not a slow box: ' + e.message); });
    await p.waitForTimeout(300);
    const bad = await read();
    assert.equal(bad.accent, 'default', 'the store keeps its own colour: ' + JSON.stringify(bad));
    assert.equal(bad.dataAccent, null, 'the page keeps the colour the store holds: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Colour updated/.test(n)), 'no sentence may say the colour changed when the page did not change; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
  });
  console.log('round13903: the accent dot does not say the colour changed when the store refused it');
})().catch((e) => { console.error('round13903 FAIL: ' + (e && e.message)); process.exit(1); });
