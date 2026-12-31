// Round 17233 (w3-storage): two tabs and the queue modes - the second tab follows the first, and its own press builds on
// what it was shown.
// Measured on the tip: A pressed Shuffle (store shuffle:true), B's chip read "Shuffle: on" within 900 ms, B's own press
// wrote shuffle:false, and A followed back. The bundle carries a storage listener for vp-queue-modes.v1, so this is right
// today - but nothing held it, and a mode flip that a second tab does not see is how two tabs end up disagreeing about
// what the queue will do next.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], later: [], queue: [{ id: 'aaaaaaaaaaa', title: 'a' }], favs: [] }));
    localStorage.setItem('vp-queue-modes.v1', JSON.stringify({ shuffle: false, repeat: false, auto: true }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const B = await p.context().newPage();
  B.setDefaultTimeout(30000);
  await B.goto(new URL(p.url()).origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(700);
  const chip = (pg) => pg.evaluate(() => { const el = document.getElementById('shuffleQueueBtn'); return el ? { pressed: el.getAttribute('aria-pressed'), text: (el.textContent || '').trim() } : null; });
  const store = (pg) => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-queue-modes.v1') || 'null'); } catch (e) { return null; } });
  assert.equal((await chip(p)).pressed, 'false', 'premise: Shuffle is off in the first tab');
  assert.equal((await chip(B)).pressed, 'false', 'premise: and off in the second');
  await p.bringToFront();
  const pressed = await p.evaluate(() => { const b = document.getElementById('shuffleQueueBtn'); if (!b) return false; b.click(); return true; });
  assert.ok(pressed, 'the Shuffle chip was on screen to press');
  let seen = null;
  for (let i = 0; i < 20; i++) { seen = await chip(B); if (seen && seen.pressed === 'true') break; await B.waitForTimeout(150); }
  assert.equal(seen && seen.pressed, 'true', 'the second tab reads Shuffle on after the first tab pressed it: ' + JSON.stringify(seen));
  assert.deepEqual(await store(p), { shuffle: true, repeat: false, auto: true }, 'and the device holds the mode the first tab set');
  await B.bringToFront();
  const pressedB = await B.evaluate(() => { const b = document.getElementById('shuffleQueueBtn'); if (!b) return false; b.click(); return true; });
  assert.ok(pressedB, 'the second tab had the chip to press back');
  await B.waitForTimeout(700);
  assert.deepEqual(await store(B), { shuffle: false, repeat: false, auto: true }, 'the second tab pressed from the state it was shown, so Shuffle goes back off');
  let back = null;
  for (let i = 0; i < 20; i++) { back = await chip(p); if (back && back.pressed === 'false') break; await p.waitForTimeout(150); }
  assert.equal(back && back.pressed, 'false', 'and the first tab follows back: ' + JSON.stringify(back));
  assert.deepEqual(errors, []);
  console.log('PASS the queue modes follow another tab and a press builds on what it was shown');
}).catch((e) => { console.error(e); process.exitCode = 1; });
