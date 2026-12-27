// Round 9807 (w18): the storage card painted when the page loaded, when it was opened and when its own Clear was
// used, and never for anything another tab did. So with the card open in one tab a store written by another tab never
// reached it: the summary kept the count and the size it had painted, and the entry itself was missing from the one
// place that lists what this device holds and can clear it - a person looking for the store they had just filled in
// the other tab read "(4 entries)" while the device held five. The card follows a vp- key written by another tab
// while it is open now.
//
// The measurement is the difference the other tab made, not the card's whole content: the count the card shows has to
// gain exactly the entries the device gained, and the card has to name the store that was written.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  // tab B: the card, opened the way a person opens it
  const B = await c.newPage();
  await B.goto(origin + '/?cb=9807B', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(600);
  const opened = await B.evaluate(() => {
    const d = document.getElementById('storageCard298');
    if (!d) return false;
    if (!d.open) { const s = d.querySelector('summary'); if (s) s.click(); }
    return d.open === true;
  });
  assert.ok(opened, 'the storage card is on the page and opens');
  await B.waitForTimeout(300);
  const read = () => B.evaluate(() => {
    const keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('vp-') === 0) keys.push(k); }
    const rows = document.getElementById('storageRows298');
    const sum = document.getElementById('storageSum298');
    return { keys: keys.length, hasLib: keys.indexOf('vp-library.v1') >= 0, sum: sum ? sum.textContent : '', rows: rows ? rows.textContent : '' };
  });
  const before = await read();
  assert.equal(before.hasLib, false, 'this device holds no library yet: ' + JSON.stringify(before.sum));
  // tab A: a person adds the video they are watching to their favourites, which writes the library store
  const A = await c.newPage();
  await A.goto(origin + '/?v=dQw4w9WgXcQ&cb=9807A', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await A.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await A.waitForTimeout(700);
  await A.locator('#favBtn').click();
  await A.waitForFunction(() => {
    try { const l = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return !!(l && Array.isArray(l.favs) && l.favs.length); } catch (e) { return false; }
  }, null, { timeout: 15000 });
  await B.waitForTimeout(1200);
  const after = await read();
  const gained = after.keys - before.keys;
  assert.ok(gained >= 1, 'the other tab wrote a store this device did not hold (' + before.keys + ' -> ' + after.keys + ')');
  const count = (t) => { const m = /\((\d+)\s*entr/.exec(String(t || '')); return m ? Number(m[1]) : -1; };
  assert.ok(count(before.sum) > 0, 'the summary counts its entries before the write: ' + JSON.stringify(before.sum));
  assert.equal(count(after.sum) - count(before.sum), gained, 'the open card gains exactly the entries the device gained (summary ' + JSON.stringify(before.sum) + ' -> ' + JSON.stringify(after.sum) + ')');
  assert.ok(after.rows.indexOf('vp-library.v1') >= 0, 'and the card names the store the other tab wrote: ' + JSON.stringify(String(after.rows).slice(0, 300)));
  console.log('PASS the storage card follows another tab (' + before.sum + ' -> ' + after.sum + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
