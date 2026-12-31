// Round 16735 (w31): Remove on a Continue watching row takes the row off the card.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 rows, vp-resume.v1 pointing at
// zebravid000: the Continue card's Remove said "Removed from Continue watching - still undoable after the reload", the
// row stayed on the card at 1.2 s and at 4.2 s, the store still held the row at t=120, and a reload showed it again.
//
// This guard pins three things: the row leaves the card and its position leaves the store, the note says what really
// happened, and the note's Undo puts the row and the position back - and the removal survives a reload.
// The history row itself must stay: only the Continue position goes.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
function rows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 600, dur: 600, done: true });
  for (let i = 0; i < 5; i++) h.push({ id: 'zebravid' + String(i).padStart(3, '0'), title: 'zebra clip ' + i, ts: midnight - 3 * DAY - i * 1000, t: 120, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate(({ rows }) => {
        localStorage.clear(); sessionStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
        localStorage.setItem('vp-resume.v1', JSON.stringify({ id: 'zebravid000', t: 120 }));
      }, { rows: rows() });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); window.vpConfirm = async function () { return true; }; });
    };
    const card = async () => p.evaluate(() => {
      const ul = document.getElementById('continueList');
      const hit = ul ? Array.from(ul.querySelectorAll('button, a')).some((x) => /zebra clip 0$/.test(x.getAttribute('aria-label') || '')) : false;
      return { n: ul ? ul.querySelectorAll('li').length : -1, hasRow: hit };
    });
    const store = async () => p.evaluate(() => {
      const h = JSON.parse(localStorage.getItem('vp-library.v1')).hist || [];
      const z = h.filter((x) => x.id === 'zebravid000')[0];
      return { n: h.length, zebra0: z ? (typeof z.t === 'number' ? z.t : 'noT') : 'missing' };
    });
    const toastText = async () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    const clickRemove = async () => p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#continueList button, #continueList a')).find((x) => /^Remove: zebra clip 0$/.test(x.getAttribute('aria-label') || ''));
      if (!b) return false; b.click(); return true;
    });
    const clickUndo = async () => p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      const before = await card();
      assert.equal(before.hasRow, true, '(' + width + ') the row is on the Continue card: ' + JSON.stringify(before));
      assert.equal((await store()).zebra0, 120, '(' + width + ') the store holds its position');
      assert.equal(await clickRemove(), true, '(' + width + ') the row carries its Remove chip');

      // (a) the row leaves the card and its position leaves the store
      await p.waitForFunction(() => {
        const ul = document.getElementById('continueList');
        if (!ul) return false;
        return ! Array.from(ul.querySelectorAll('button, a')).some((x) => /zebra clip 0$/.test(x.getAttribute('aria-label') || ''));
      }, null, { timeout: 9000 }).catch(() => {});
      const afterCard = await card();
      assert.equal(afterCard.hasRow, false, '(' + width + ') the row leaves the card: ' + JSON.stringify(afterCard));
      const afterStore = await store();
      assert.equal(afterStore.zebra0, 'noT', '(' + width + ') the store row loses its position: ' + JSON.stringify(afterStore));
      assert.equal(afterStore.n, 25, '(' + width + ') and the history row itself stays: ' + JSON.stringify(afterStore));

      // (b) the note says what really happened
      const said = await toastText();
      assert.match(said, /Removed from Continue watching/, '(' + width + ') the note says what it did: ' + JSON.stringify(said));

      // (c) Undo puts the row and the position back
      assert.equal(await clickUndo(), true, '(' + width + ') the note offers its Undo');
      await p.waitForFunction(() => {
        const ul = document.getElementById('continueList');
        if (!ul) return false;
        return  Array.from(ul.querySelectorAll('button, a')).some((x) => /zebra clip 0$/.test(x.getAttribute('aria-label') || ''));
      }, null, { timeout: 9000 }).catch(() => {});
      const backCard = await card();
      assert.equal(backCard.hasRow, true, '(' + width + ') Undo puts the row back on the card: ' + JSON.stringify(backCard));
      assert.equal((await store()).zebra0, 120, '(' + width + ') and the position comes back');

      // the removal itself survives a reload (fresh card, so the row's own chip is back)
      await seed();
      assert.equal(await clickRemove(), true, '(' + width + ') the chip is there on a fresh card');
      await p.waitForFunction(() => {
        const ul = document.getElementById('continueList');
        if (!ul) return false;
        return !Array.from(ul.querySelectorAll('button, a')).some((x) => /zebra clip 0$/.test(x.getAttribute('aria-label') || ''));
      }, null, { timeout: 9000 }).catch(() => {});
      await p.reload({ waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2600));
      const reloadedCard = await card();
      assert.equal(reloadedCard.hasRow, false, '(' + width + ') the removal survives a reload: ' + JSON.stringify(reloadedCard));
      assert.equal((await store()).zebra0, 'noT', '(' + width + ') and the store still has no position for it');
    }

    console.log('PASS remove-from-continue-takes-the-row-off-the-card: the row and its position go, the note is true, Undo puts both back, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
