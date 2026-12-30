// Run with: node tests/round11807-every-rating-writer-refuses-out-loud.browser.cjs
//
// Round 11807 (lane 11, channels/ratings/feed). A pin, test-only. vp-rate.v1 has three writers a person can reach: the star
// badge on a library row, the Rate backlog card's five buttons, and the "Enjoyed it? Tap a star" card that appears when a
// favourite finishes. Round 11806 fixed the third, which closed the card over a rating the store never kept. The other two
// already decide by the write - the badge returns before its note, the backlog card returns before its - but nothing held that,
// and the three are copies of one rule.
//
// Each writer is driven in its own page load with a store that refuses the write: no note claims the rating was saved, the
// store still holds what it held, and the control is still there to try again. The third writer is held by round 11806.
//
// Two traps this pin is written around, both measured today: the app's note line is a queue, so a note written for one tap can
// speak during the next one - each block here starts on a fresh page instead of trying to out-wait the queue; and a reload
// throws away the page's patches, so the storage stub goes on after every reload, not before.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'bbbbbbbbbbb';

  const seed = async () => {
    await p.evaluate(() => { try { delete window.__refuseRate; } catch (e) {} });
    await p.evaluate((ids) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [{ id: ids.a, title: 'First favourite' }],
        favs: [{ id: ids.a, title: 'First favourite' }, { id: ids.b, title: 'Second favourite' }],
        queue: [], later: []
      }));
      localStorage.setItem('vp-rate.v1', JSON.stringify({ [ids.a]: 2 }));
    }, { a: A, b: B });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.evaluate(() => {
      window.__toastLog = [];
      try {
        new MutationObserver(() => {
          const el = document.getElementById('vpToast');
          if (!el) return;
          const t = (el.textContent || '').trim();
          if (t && window.__toastLog[window.__toastLog.length - 1] !== t) window.__toastLog.push(t);
        }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
      } catch (e) {}
      window.__refuseRate = true;
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'vp-rate.v1' && window.__refuseRate === true) throw new DOMException('quota', 'QuotaExceededError');
        return orig.apply(this, arguments);
      };
    });
    await p.waitForTimeout(900);
  };
  const read = () => p.evaluate(() => ({
    log: (window.__toastLog || []).slice(),
    store: localStorage.getItem('vp-rate.v1') || '',
    badge: (function () { const b = document.querySelector('.rate-badge'); return b ? b.textContent.trim() : null; })(),
    backlogRows: [...document.querySelectorAll('#rbList li')].map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40))
  }));
  const store = (s) => s.replace(/\s/g, '');

  // --- the star badge on a library row
  await seed();
  const badgeBefore = await read();
  assert.ok(/★\s*2/.test(badgeBefore.badge || ''), 'the badge shows the saved rating: ' + badgeBefore.badge);
  assert.equal(await p.evaluate(() => { const b = document.querySelector('.rate-badge'); if (!b) return false; b.click(); return true; }), true, 'the badge is on the row');
  await p.waitForTimeout(3000);
  const badgeAfter = await read();
  assert.ok(!badgeAfter.log.some((t) => /Rating saved|rating cleared/.test(t)),
    'a refused badge tap claims nothing: ' + JSON.stringify(badgeAfter.log));
  assert.ok(badgeAfter.log.some((t) => /Could not save|storage/i.test(t)),
    'and says the store refused it: ' + JSON.stringify(badgeAfter.log));
  assert.ok(/★\s*2/.test(badgeAfter.badge || ''), 'and the badge still shows what the store holds: ' + badgeAfter.badge);
  assert.ok(/dQw4w9WgXcQ":2/.test(store(badgeAfter.store)), 'and the store is unchanged: ' + badgeAfter.store);

  // --- the Rate backlog card's buttons, on a fresh page so no note is left to speak during this one
  await seed();
  const rowsBefore = await read();
  assert.ok(rowsBefore.backlogRows.some((r) => /Second favourite/.test(r)), 'the unrated favourite is in the backlog: ' + JSON.stringify(rowsBefore.backlogRows));
  const tapStar = (label) => p.evaluate((lbl) => {
    for (const li of document.querySelectorAll('#rbList li')) {
      const b = [...li.querySelectorAll('button')].find((x) => (x.textContent || '').trim() === lbl);
      if (b) { b.click(); return true; }
    }
    return false;
  }, label);
  assert.equal(await tapStar('★3'), true, 'the backlog row has its star buttons');
  await p.waitForTimeout(3000);
  const backlogAfter = await read();
  assert.ok(!backlogAfter.log.some((t) => /Rated/.test(t)), 'a refused backlog tap claims nothing: ' + JSON.stringify(backlogAfter.log));
  assert.ok(backlogAfter.log.some((t) => /Could not save|storage/i.test(t)), 'and says the store refused it: ' + JSON.stringify(backlogAfter.log));
  assert.ok(!/bbbbbbbbbbb/.test(backlogAfter.store), 'and the store holds no rating for it: ' + backlogAfter.store);
  assert.ok(backlogAfter.backlogRows.some((r) => /Second favourite/.test(r)),
    'and the row is still there to try again: ' + JSON.stringify(backlogAfter.backlogRows));

  // --- and the control is live: with the store willing again the same tap saves
  await p.evaluate(() => { window.__refuseRate = false; });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  assert.equal(await tapStar('★3'), true, 'the row is still there after a reload');
  await p.waitForTimeout(2500);
  const saved = await read();
  assert.ok(/bbbbbbbbbbb":3/.test(store(saved.store)), 'a willing store keeps the rating: ' + saved.store);
  assert.ok(!saved.backlogRows.some((r) => /Second favourite/.test(r)), 'and the rated row leaves the backlog: ' + JSON.stringify(saved.backlogRows));

  assert.deepEqual(errors, []);
  console.log('round11807: every rating writer refuses out loud, keeps the store, and keeps the control that can try again');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
