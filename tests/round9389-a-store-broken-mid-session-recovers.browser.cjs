// Round 9389: a store that goes bad while the app is open used to kill every later save of that feature, silently and
// for the rest of the session. Measured on the previous main: another tab wrote "{broken" into vp-lp-pos.v1, the file
// played on six seconds, and the store still held "{broken" - the parse threw inside the save's own catch and nothing
// was written. The boot scan from round 9388 only sees damage that was there at load.
// Now the save copies the raw bytes to vp-corrupt-<store> first (never over 100 KB), carries on with an empty map, and
// says one sentence in the app's own words.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const raw = () => p.evaluate(() => { try { return localStorage.getItem('vp-lp-pos.v1'); } catch (e) { return 'ERR'; } });
  const note = () => p.evaluate(() => { const el = document.getElementById('vpToast'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120) : ''; });
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(800);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e.message).slice(0, 90)));
  await p.locator('#lpFile').setInputFiles(A);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => { lpVideo.currentTime = 40; lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(6000);
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
  await p.waitForTimeout(600);
  assert.ok((await raw() || '').length > 2, 'a place is saved before the damage');
  // another tab writes a broken value into the same store, mid-session
  const p2 = await c.newPage(); p2.on('pageerror', () => {});
  await p2.goto(p.url(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch((e) => { throw new Error('round9389-a-store-broken-mid-session-recovers: the app never reached its ready flag within its timeout - the recovery this guard measures starts from the booted app, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p2.evaluate(() => localStorage.setItem('vp-lp-pos.v1', '{broken'));
  await p2.close();
  await p.waitForTimeout(400);
  assert.equal(await raw(), '{broken', 'the broken value really is in the store mid-session');
  // record the line from here on: the sentence may arrive on the first save after the damage, not the last
  await p.evaluate(() => {
    window.__notes9389 = [];
    window.__rec9389 = setInterval(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100) : '';
      if (t && window.__notes9389[window.__notes9389.length - 1] !== t) window.__notes9389.push(t);
    }, 100);
  });
  // keep playing: the next save has to cope, keep the bytes, and carry on
  await p.evaluate(() => { lpVideo.currentTime = 80; lpVideo.play().catch(() => {}); });
  await p.waitForTimeout(6500);
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
  await p.waitForTimeout(700);
  const after = await raw();
  assert.notEqual(after, '{broken', 'the next save repairs the store instead of failing on it (' + after + ')');
  assert.ok(after && JSON.parse(after), 'and what it wrote is readable JSON (' + after + ')');
  assert.equal(await p.evaluate(() => localStorage.getItem('vp-corrupt-vp-lp-pos.v1')), '{broken', 'the raw bytes are kept under their own key');
  const notes9389 = await p.evaluate(() => { clearInterval(window.__rec9389); return window.__notes9389 || []; });
  const said = notes9389.find(t => /Could not read your saved/.test(t)) || '';
  assert.ok(/Could not read your saved .* Starting fresh/.test(said), 'the person is told once (' + said + ') notes=' + JSON.stringify(notes9389));
  assert.ok(/copy was kept/.test(said), 'and that a copy was kept (' + said + ')');
  assert.deepEqual(errors, [], 'and nothing threw (' + JSON.stringify(errors) + ')');
  // the feature still works: the repaired store takes the place again
  const kept = JSON.parse(await raw());
  const k = Object.keys(kept)[0];
  assert.ok(k && (typeof kept[k] === 'number' ? kept[k] : kept[k].t) >= 78, 'the place after the repair is the one that was played (' + JSON.stringify(kept) + ')');
  console.log('PASS a store broken mid-session is copied, repaired on the next save, announced once, and the place keeps working');
}).catch(e => { console.error(e); process.exitCode = 1; });
