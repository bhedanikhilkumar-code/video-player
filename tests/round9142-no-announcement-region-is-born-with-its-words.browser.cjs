// Round 9142: the defect 9140 fixed was one instance of a class - a live region that arrives already containing its
// text is never announced, because a reader announces a change inside a region that was there before the words. The
// toast was the instance we found; this asks the class-wide question on a battery of ordinary actions, and pins the
// answer: after load, nothing that a reader watches is created with words already in it, and the words that do arrive
// arrive inside regions that existed at load.
//
// Measured on main before this test: an import and a language switch produced 0 regions inserted after load and 87
// text changes inside regions present at load (dataSize, queueTime, plTotalLine, backupAge, libBackupMsg); the refusal
// path adds the toast. The floor below stops an app that has gone silent from passing by saying nothing at all.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (String(k).indexOf('vp-') === 0) throw new DOMException('quota', 'QuotaExceededError'); return orig.call(this, k, v); };
  });
  await boot();
  await p.evaluate(() => {
    const isRegion = el => el.nodeType === 1 && (el.hasAttribute('aria-live') || ['status', 'alert', 'log'].indexOf(el.getAttribute('role')) >= 0);
    const regionOf = node => { let e = node.nodeType === 1 ? node : node.parentElement; while (e && e !== document.body) { if (isRegion(e)) return e; e = e.parentElement; } return null; };
    const known = new WeakSet();
    document.querySelectorAll('[aria-live],[role="status"],[role="alert"],[role="log"]').forEach(e => known.add(e));
    const label = el => el.id || (String(el.className || '').slice(0, 26) + '|' + el.tagName.toLowerCase());
    window.__born9142 = { inserted: [], changed: [] };
    new MutationObserver(ms => {
      for (const m of ms) {
        if (m.type === 'childList') for (const n of m.addedNodes) if (n.nodeType === 1) {
          const born = el => { if (!known.has(el)) { known.add(el); const words = (el.textContent || '').trim(); if (words) window.__born9142.inserted.push({ who: label(el), words: words.slice(0, 60) }); } };
          if (isRegion(n)) born(n);
          if (n.querySelectorAll) n.querySelectorAll('[aria-live],[role="status"],[role="alert"]').forEach(born);
        }
        const t = m.type === 'characterData' ? m.target.parentElement : m.target;
        const r = t && regionOf(t);
        if (r && (r.textContent || '').trim()) window.__born9142.changed.push({ who: label(r), words: (r.textContent || '').trim().slice(0, 60) });
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  });

  // 1. A save the browser refuses - the case a fresh page says first.
  await p.evaluate(() => { const b = document.getElementById('themeBtn') || document.getElementById('actThemeBtn'); if (b) b.click(); });
  await p.waitForTimeout(600);
  // 2. A backup import - the card's own result line.
  await p.evaluate(() => { window.vpConfirm = function () { return Promise.resolve(true); }; });
  const backup = { app: 'video-player', version: 1, exported: new Date().toISOString(),
    queue: [{ id: 'abcdefghijk', title: 'A readable video', ts: Date.now() }],
    favourites: [{ id: 'abcdefghijk', title: 'A readable video' }],
    history: [{ id: 'abcdefghijk', title: 'A readable video', ts: Date.now() }] };
  await p.locator('#libImportFile').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) });
  await p.waitForTimeout(1600);
  // 3. A language switch - every line on the page repaints.
  await p.evaluate(() => { const b = document.getElementById('langBtn'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const seen = await p.evaluate(() => window.__born9142);
  assert.deepEqual(seen.inserted, [], 'no region a reader watches is created with words already in it: ' + JSON.stringify(seen.inserted.slice(0, 5)));
  assert.ok(seen.changed.length >= 3, 'and the page did talk during the battery, so silence is not the reason the list is empty: ' + seen.changed.length);
  assert.ok(seen.changed.some(c => c.who === 'vpToast'), 'the refusal arrived in the region that was already there: ' + JSON.stringify(seen.changed.slice(0, 6)));
  assert.ok(seen.changed.some(c => c.who === 'libBackupMsg'), 'and so did the import result: ' + JSON.stringify(seen.changed.slice(0, 6)));
  console.log('PASS no announcement region is born with its words: ' + seen.changed.length + ' changes in regions that existed at load');
}).catch(error => { console.error(error); process.exitCode = 1; });
