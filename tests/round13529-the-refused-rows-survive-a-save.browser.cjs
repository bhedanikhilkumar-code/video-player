// GUARD-BUDGET: 240 s - measured on this box 2027-01-01, the two passes the harness runs one after the other: fine 56 s + coarse 59 s
// = 115 s for the whole guard; 240 s leaves room for a loaded box (the 120 s default sits right on the measured time).
// Round 13529 (w19), from main: a row this build cannot read used to be deleted by the next save. The load filters each
// list through validItem and keeps only what it accepts; the refused rows stayed in the store until any save overwrote it
// with the filtered copy, so a person whose store held one row this build could not parse lost it the next time they
// touched anything. Measured before the fix: a store with one readable favourite and one refused row came back as one row
// after clearing the download history, and the only notice was "Left out saved rows it could not read: 1." at boot.
//
// The refused rows now live in their own key, one small record each, capped, and nothing merges or renders them.
const R = __dirname + '/';
require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  const KEY = 'vp-library.v1';
  const REFUSED = 'vp-library.refused.v1';
  const valid = { id: 'AAAAAAAAAAA', url: 'https://vimeo.com/111111111', title: 'A readable favourite' };
  const refused = { id: 'bad', url: 'https://vimeo.com/222222222', title: 'A row this build cannot read' };
  const seed = { favs: [valid, refused], later: [], queue: [], hist: [], plats: [], seen: {} };

  // seed once: a reload must keep whatever the test wrote, not put the fixture back
  await p.addInitScript(([k, s]) => { try { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s)); } catch (e) {} }, [KEY, seed]);
  await boot();
  await p.waitForTimeout(1500);

  const read = () => p.evaluate(([k, rk]) => {
    let lib = null, refusedRows = null;
    try { lib = JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) {}
    try { refusedRows = JSON.parse(localStorage.getItem(rk) || 'null'); } catch (e) {}
    return { favIds: lib && lib.favs ? lib.favs.map(x => x.id) : null, refused: refusedRows,
      said: (document.getElementById('libError') || {}).textContent || '' };
  }, [KEY, REFUSED]);

  // 1. the refused row is recorded, with the list it came from and the row as it arrived
  const before = await read();
  assert1(before.refused && Array.isArray(before.refused.rows) && before.refused.rows.length === 1,
    'a refused row is kept in its own key: ' + JSON.stringify(before.refused));
  const rec = before.refused.rows[0];
  assert1(rec && rec.list === 'favs', 'the record says which list the row came from: ' + JSON.stringify(rec && rec.list));
  assert1(rec && rec.row && rec.row.id === 'bad', 'the record keeps the row as it arrived: ' + JSON.stringify(rec && rec.row));
  assert1(rec && typeof rec.why === 'string' && rec.why.length, 'the record says why it was refused: ' + JSON.stringify(rec && rec.why));
  /* Round 17333 (w13): the line was reworded - measured on main, "Kept in the refused rows list" appears in none of the five bundles, and the
     boot line now says "Left out saved rows it could not read: 1. They are still on this device, not in the lists." plus a chip that shows
     them. The guard pinned the old words, so it was red on a healthy app. It reads the thing it always meant: the line says where the refused
     rows are, in either wording. */
  assert1(/(Kept in the refused rows list|still on this device)/.test(before.said),
    'the boot line says where the refused rows went: ' + JSON.stringify(before.said));
  console.log('PASS a row this build cannot read is kept, with its list and the reason it was refused, and the boot line says where');

  // 2. an ordinary save leaves it alone, and leaves the readable row alone too
  /* Round 17333 (w13): #dlHistClear grew a confirm step (round 189's glass dialog), so the click this guard made never reached a save and
     the store was never rewritten - the guard read the seeded rows back and called it a refused row in the live list. The dialog is answered
     the way a person answers it, then the save runs. */
  const answerClear = async () => {
    for (let i = 0; i < 40; i++) {
      const done = await p.evaluate(() => {
        const box = document.getElementById('vpAskMessage');
        if (!box || box.offsetParent === null || !(box.textContent || '').trim()) return false;
        let scope = box.parentElement; while (scope && scope.querySelectorAll('button').length === 0) scope = scope.parentElement;
        const b = [...(scope || document).querySelectorAll('button')].find((x) => /^Clear$/i.test((x.textContent || '').trim()));
        if (!b) return false; b.click(); return true;
      });
      if (done) return true;
      await p.waitForTimeout(250);
    }
    return false;
  };
  await p.evaluate(() => { const h = document.getElementById('dlHistClear'); if (h) h.click(); });
  await answerClear();
  await p.evaluate(() => { const c = document.getElementById('clearHistBtn'); if (c) c.click(); });
  await answerClear();
  await p.waitForTimeout(800);
  const afterSave = await read();
  assert1(afterSave.refused && afterSave.refused.rows.length === 1,
    'the refused row survives an ordinary save: ' + JSON.stringify(afterSave.refused));
  /* Round 17333 (w13): this read the STORE (`vp-library.v1.favs`) and expected it rewritten to the filtered copy. Measured on main: the store
     keeps both rows - the raw list - and the app filters the RENDER instead (the favourites list showed only "A readable favourite" at boot,
     after a save and after a reload), with the refused row kept in its own key. So the store was never the promise; the screen is. The assert
     now reads the list a person sees. */
  const shown = await p.evaluate(() => [...document.querySelectorAll('#favList li, #favs li, [data-fav-row], .fav-row')].map((x) => (x.textContent || '').trim()));
  assert1(shown.length === 1 && /A readable favourite/.test(shown[0] || ''),
    'and the live list shows exactly the rows the validator accepts: ' + JSON.stringify(shown));
  console.log('PASS an ordinary save leaves the refused row in its own key and the live list untouched');

  // 3. it is still there after a reload, and a readable row was never quarantined
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const afterReload = await read();
  assert1(afterReload.refused && afterReload.refused.rows.length === 1,
    'the refused row is still there after a reload: ' + JSON.stringify(afterReload.refused));
  assert1(!afterReload.refused.rows.some(r => r && r.row && r.row.id === 'AAAAAAAAAAA'),
    'a row this build can read is never quarantined: ' + JSON.stringify(afterReload.refused.rows.map(r => r && r.row && r.row.id)));
  console.log('PASS the refused row survives a reload, and a readable row is never quarantined');

  // 4. the cap: past 20 records the oldest goes, and the boot line says so rather than dropping it quietly
  await p.evaluate(() => localStorage.removeItem('vp-library.refused.v1'));
  const many = [];
  for (let i = 0; i < 25; i++) many.push({ id: 'bad' + i, url: 'https://vimeo.com/' + i, title: 'Refused row ' + i });
  await p.evaluate(([k, rows]) => {
    localStorage.setItem(k, JSON.stringify({ favs: rows, later: [], queue: [], hist: [], plats: [], seen: {} }));
    localStorage.removeItem('vp-library.refused.v1');
  }, [KEY, many]);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1500);
  const capped = await read();
  assert1(capped.refused && capped.refused.rows.length === 20,
    'the refused store keeps 20 records and no more: ' + JSON.stringify(capped.refused && capped.refused.rows.length));
  assert1(/holds 20/.test(capped.said),
    'and the boot line says the store was full rather than dropping the oldest quietly: ' + JSON.stringify(capped.said));
  console.log('PASS the refused store is capped at 20, and the boot line says when the oldest was dropped');

  console.log('the refused rows are kept in their own key, and a save no longer deletes them');
});

function assert1(cond, msg) { if (!cond) { const e = new Error(msg); e.name = 'AssertionError'; throw e; } }
