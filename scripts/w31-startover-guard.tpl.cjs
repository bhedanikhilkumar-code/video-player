// Round %NUM% (w31): Start over clears the saved second on the store row.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 rows with the five half-watched ones set
// aside (the Continue card shows them): Start over on "zebra clip 0" said "Playing from the beginning", the card still
// read "2:00 / 10:00", and the store still held t=120 - so the next open offered the same old second again.
//
// This guard pins: the store row loses its second, the row leaves the Continue card, the note says what it did, the Undo
// puts the second back (and the row with it), and a fresh Start over survives a reload.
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
    const pos = async () => p.evaluate(() => {
      const h = JSON.parse(localStorage.getItem('vp-library.v1')).hist || [];
      const z = h.filter((x) => x.id === 'zebravid000')[0];
      return z ? (typeof z.t === 'number' ? z.t : 'noT') : 'missing';
    });
    const cardHas = async () => p.evaluate(() => Array.from(document.querySelectorAll('#continueList button, #continueList a')).some((x) => /zebra clip 0$/.test(x.getAttribute('aria-label') || '')));
    const toastText = async () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    const startOver = async () => p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#continueList button, #continueList a')).find((x) => /^Start over: zebra clip 0$/.test(x.getAttribute('aria-label') || ''));
      if (!b) return false; b.click(); return true;
    });
    const undo = async () => p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });
    const waitCard = async (want) => p.waitForFunction((w) => {
      const has = Array.from(document.querySelectorAll('#continueList button, #continueList a')).some((x) => /zebra clip 0$/.test(x.getAttribute('aria-label') || ''));
      return w ? has : !has;
    }, want, { timeout: 9000 }).catch(() => {});

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      assert.equal(await pos(), 120, '(' + width + ') the store holds the saved second');
      assert.equal(await startOver(), true, '(' + width + ') the row carries Start over');

      await waitCard(false);
      assert.equal(await pos(), 'noT', '(' + width + ') the store row loses its second: ' + JSON.stringify(await pos()));
      assert.equal(await cardHas(), false, '(' + width + ') and the row leaves the card');
      const said = await toastText();
      assert.match(said, /Playing from the beginning/, '(' + width + ') the note says what it did: ' + JSON.stringify(said));

      assert.equal(await undo(), true, '(' + width + ') the note offers its Undo');
      await waitCard(true);
      assert.equal(await pos(), 120, '(' + width + ') Undo puts the second back: ' + JSON.stringify(await pos()));
      assert.equal(await cardHas(), true, '(' + width + ') and the row comes back on the card');

      // a fresh Start over survives a reload
      await seed();
      assert.equal(await startOver(), true, '(' + width + ') Start over is there on a fresh card');
      await waitCard(false);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2600));
      assert.equal(await pos(), 'noT', '(' + width + ') the clear survives a reload');
      assert.equal(await cardHas(), false, '(' + width + ') and the row is still off the card');
    }

    console.log('PASS start-over-clears-the-saved-second: the store row loses it, the row leaves the card, the note is true, Undo puts it back, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
