// Round %NUM% (w31): the picked Remove on Continue watching clears the picked rows' seconds.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 rows with the five half-watched ones set
// aside: Pick many -> All ("5 picked") -> Remove said "Removed from Continue watching", the card still held all five
// rows, the store still held every position (t=120), and the Undo said "Positions restored." over positions that never
// moved.
//
// This guard pins: the card empties, the store loses those seconds, the history rows stay, the note is true, the Undo
// puts every second back, and a fresh picked Remove survives a reload.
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
    const card = async () => p.evaluate(() => document.querySelectorAll('#continueList li').length);
    const store = async () => p.evaluate(() => {
      const h = JSON.parse(localStorage.getItem('vp-library.v1')).hist || [];
      return { n: h.length, withPos: h.filter((x) => typeof x.t === 'number' && x.t > 0 && x.done !== true).length };
    });
    const toastText = async () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    const pickAllAndRemove = async () => {
      const on = await p.evaluate(() => { const b = document.getElementById('contManyBtn333'); if (!b) return false; if (!/on/.test((b.getAttribute('aria-pressed') || '') + (b.textContent || ''))) b.click(); return true; });
      await new Promise((r) => setTimeout(r, 700));
      const all = await p.evaluate(() => { const b = document.getElementById('contManyAll333'); if (!b) return false; b.click(); return true; });
      await new Promise((r) => setTimeout(r, 500));
      const picked = await p.evaluate(() => ((document.getElementById('contManyCount333') || {}).textContent || '').trim());
      const rm = await p.evaluate(() => { const b = document.getElementById('contManyRm333'); if (!b) return false; b.click(); return true; });
      return { on: on && all && rm, picked: picked };
    };
    const undo = async () => p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });
    const waitCard = async (want) => p.waitForFunction((w) => {
      const n = document.querySelectorAll('#continueList li').length;
      return w === 0 ? n === 0 : n > 0;
    }, want, { timeout: 9000 }).catch(() => {});

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      assert.equal(await card(), 5, '(' + width + ') the card holds the five set-aside rows');
      assert.equal((await store()).withPos, 5, '(' + width + ') the store holds their seconds');
      const did = await pickAllAndRemove();
      assert.equal(did.on, true, '(' + width + ') Pick many, All and Remove all work: ' + JSON.stringify(did));
      assert.match(did.picked, /5 picked/, '(' + width + ') all five are picked: ' + JSON.stringify(did.picked));

      await waitCard(0);
      assert.equal(await card(), 0, '(' + width + ') the card empties: ' + JSON.stringify(await card()));
      const gone = await store();
      assert.equal(gone.withPos, 0, '(' + width + ') the store loses those seconds: ' + JSON.stringify(gone));
      assert.equal(gone.n, 25, '(' + width + ') and the history rows stay: ' + JSON.stringify(gone));
      const said = await toastText();
      assert.match(said, /Removed from Continue watching/, '(' + width + ') the note says what it did: ' + JSON.stringify(said));

      assert.equal(await undo(), true, '(' + width + ') the note offers its Undo');
      await waitCard(5);
      assert.equal(await card(), 5, '(' + width + ') Undo brings the card back');
      assert.equal((await store()).withPos, 5, '(' + width + ') and every second comes back');

      // a fresh picked Remove survives a reload
      await seed();
      const again = await pickAllAndRemove();
      assert.equal(again.on, true, '(' + width + ') the picked Remove is there on a fresh card');
      await waitCard(0);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2600));
      assert.equal(await card(), 0, '(' + width + ') the removal survives a reload');
      assert.equal((await store()).withPos, 0, '(' + width + ') and the store still has no seconds for them');
    }

    console.log('PASS the-picked-remove-clears-the-picked-rows-seconds: the card empties, the seconds go, the note is true, Undo puts them back, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
