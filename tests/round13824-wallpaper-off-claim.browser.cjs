// Round 13824 (w11): the wallpaper-off chip says the plain backdrop is back while the photo backdrop is still on.
//
// The off chip removes vp-wallpaper.v1 inside a try/catch with an empty catch, then repaints and says "Wallpaper off - the
// plain backdrop is back." whatever happened. With the removal refused the store keeps the photo, the backdrop stays on
// the page, and a reload keeps it - so the sentence claims a state the app never reached. This guard drives the real chip.
// GUARD-BUDGET: 100 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));
const IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

(async () => {
  await harness(async ({ p, boot }) => {
    const seed = async () => {
      await boot(); await p.waitForTimeout(1000);
      await p.evaluate((img) => { localStorage.clear(); const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.lang = 'en'; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); localStorage.setItem('vp-wallpaper.v1', img); }, IMG);
      await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1500);
      // The chip lives in a collapsed card; the guard opens every hidden ancestor so the button is on screen, the way the
      // app has it when its card is open. The chip and its handler are untouched.
      await p.evaluate(() => {
        let el = document.getElementById('wallpaperOff303');
        while (el && el !== document.body) { if (el.hidden) el.hidden = false; if (getComputedStyle(el).display === 'none') el.style.display = ''; el = el.parentElement; }
      });
      await p.waitForTimeout(150);
    };
    const click = () => p.evaluate(() => {
      const norm = (x) => String(x).replace(/[\u200b-\u200f\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
      window.__n = [];
      const t = document.getElementById('vpToast');
      if (t) new MutationObserver(() => { const x = (t.textContent || '').trim(); if (x) window.__n.push(norm(x)); }).observe(t, { childList: true, characterData: true, subtree: true });
      const b = document.getElementById('wallpaperOff303');
      if (!b || b.offsetParent === null) return 'not visible';
      b.click();
      return 'clicked ' + (b.textContent || '').trim();
    });
    const state = () => p.evaluate(() => ({
      store: localStorage.getItem('vp-wallpaper.v1'),
      on: document.documentElement.classList.contains('wp303'),
      notes: (window.__n || []).slice(),
    }));

    // passing case: the removal works, the sentence is true, and a reload keeps it off
    await seed();
    assert.equal(await click(), 'clicked Wallpaper off');
    await p.waitForTimeout(900);
    const ok = await state();
    assert.equal(ok.store, null, 'with storage working the store is cleared: ' + JSON.stringify(ok));
    assert.equal(ok.on, false, 'and the photo backdrop is gone: ' + JSON.stringify(ok));
    assert.ok(ok.notes.some((n) => /Wallpaper off - the plain backdrop is back\./.test(n)), 'the sentence is said when it worked: ' + JSON.stringify(ok.notes));
    await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(1200);
    const ok2 = await p.evaluate(() => ({ store: localStorage.getItem('vp-wallpaper.v1'), on: document.documentElement.classList.contains('wp303') }));
    assert.equal(ok2.on, false, 'a reload keeps it off: ' + JSON.stringify(ok2));

    // refused case: nothing is claimed that the app did not reach
    await seed();
    await p.evaluate(() => { Storage.prototype.removeItem = function () { throw new DOMException('blocked', 'SecurityError'); }; });
    assert.equal(await click(), 'clicked Wallpaper off');
    await p.waitForTimeout(1200);
    const bad = await state();
    assert.notEqual(bad.store, null, 'the store still holds the photo: ' + JSON.stringify(bad));
    assert.equal(bad.on, true, 'and the photo backdrop is still on the page: ' + JSON.stringify(bad));
    assert.ok(!bad.notes.some((n) => /Wallpaper off - the plain backdrop is back\./.test(n)), 'no sentence may claim the backdrop came back when it did not; notes: ' + JSON.stringify(bad.notes));
    assert.ok(bad.notes.some((n) => /Could not save: browser storage is full or blocked/.test(n)), 'the refusal is said; notes: ' + JSON.stringify(bad.notes));
  });
  console.log('round13824: the wallpaper-off chip does not claim a backdrop it did not remove');
})().catch((e) => { console.error('round13824 FAIL: ' + (e && e.message)); process.exit(1); });
