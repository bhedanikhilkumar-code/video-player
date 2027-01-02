// The downloader queue announces a row's failure through #dlQSr, a polite sr-only live region - but that region was created
// lazily at the first announcement and filled in the same task, so the first thing the queue said in a session was not a
// change inside a region that was already there. Measured before the fix: the element does not exist until the first row
// fails. It is now in the page from the start, empty and sr-only, so every announcement lands inside a region that already
// exists. This guard checks that mechanism in English, Hindi and Gujarati; whether the operating system then speaks it is
// not observable from a test, and is not claimed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const read = () => p.evaluate(() => {
    const e = document.getElementById('dlQSr');
    return { exists: !!e, text: e ? (e.textContent || '').trim() : null, role: e ? e.getAttribute('role') : null,
      live: e ? e.getAttribute('aria-live') : null, atomic: e ? e.getAttribute('aria-atomic') : null,
      shown: e ? !!e.getClientRects().length : false, h: e ? Math.round(e.getBoundingClientRect().height) : -1 };
  });

  for (const lang of ['en', 'hi', 'gu']) {
    if (lang !== 'en') {
      await p.evaluate((l) => { const k = 'vp-prefs.v1'; const prefs = JSON.parse(localStorage.getItem(k) || '{}'); prefs.lang = l; localStorage.setItem(k, JSON.stringify(prefs)); }, lang);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    }
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('dl'); });
    await p.waitForTimeout(250);

    const before = await read();
    assert.ok(before.exists, 'the queue announcement region is on the page before it has anything to say (' + lang + ')');
    assert.equal(before.text, '', 'and it is empty before the first failure (' + lang + ')');
    assert.equal(before.role, 'status', 'it is a status region (' + lang + ')');
    assert.equal(before.live, 'polite', 'it is announced politely (' + lang + ')');
    assert.equal(before.atomic, 'true', 'and it is read whole (' + lang + ')');
    assert.ok(before.h <= 2, 'it is sr-only, taking no space on screen (' + lang + '), got ' + before.h + 'px');

    // One queued link that fails: the row's own failure has to arrive as this region's text.
    // The region is shared: a later announcement overwrites an earlier one, so the guard records every value it holds
    // rather than reading once at the end and finding whatever was said last.
    await p.evaluate(() => {
      window.__vpSrSeen = [];
      const sr = document.getElementById('dlQSr');
      if (sr) new MutationObserver(() => { const t = (sr.textContent || '').trim(); if (t) window.__vpSrSeen.push(t); })
        .observe(sr, { childList: true, characterData: true, subtree: true });
      window.__vpWakeCfg8728 = { retryBase: 300 };
      window.fetch = function (u) {
        var s = String(u);
        if (s.indexOf('/tasks/') >= 0) return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ status: 'error', error: { code: 'extract_failed' } }); }, text: function () { return Promise.resolve('{}'); } });
        return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve({ id: 'q' + Math.random().toString(36).slice(2, 7) }); }, text: function () { return Promise.resolve('{}'); } });
      };
      const inp = document.getElementById('dlUrl');
      inp.value = 'https://example.com/failing'; inp.dispatchEvent(new Event('input', { bubbles: true }));
      const b = document.getElementById('dlQAllBtn'); if (b) b.click();
    });
    await p.waitForFunction(() => { const e = document.getElementById('dlQSr'); return !!(e && (e.textContent || '').trim()); }, null, { timeout: 30000 });
    await p.waitForTimeout(150);
    const after = await read();
    const said = await p.evaluate(() => window.__vpSrSeen || []);
    assert.ok(after.exists, 'the region is still the same element after it speaks (' + lang + ')');
    assert.ok(after.text.length > 5, 'the failure writes a sentence into it (' + lang + '), got ' + JSON.stringify(after.text));
    assert.ok(said.some((t) => t.indexOf('example.com') >= 0), 'one of the sentences names the link that failed (' + lang + '): ' + JSON.stringify(said));
    console.log(lang + ' before=' + JSON.stringify({ exists: before.exists, h: before.h }) + ' said=' + JSON.stringify(said.map((t) => t.slice(0, 40))));
  }
  console.log('PASS the queue announcement region is in the page before it speaks, in English, Hindi and Gujarati');
});
