// Round 14904 (w15): the "Clear map" chip emptied the in-memory watch map, threw away the store write's verdict, and told the
// person "Watch map cleared - it starts fresh from now." A refused write (storage full or blocked) leaves that sentence false:
// the store still holds the seen parts, so the map comes back on the next load while the app said it was cleared.
// The guard seeds a watch map for a video, refuses the write, presses the chip, and asks what the app says and what the map holds.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const VIDEO = 'dQw4w9WgXcQ';
const toastText = (p) => p.evaluate(() => { const e = document.getElementById('vpToast'); return e ? (e.innerText || e.textContent || '').trim() : ''; });
const chipShown = (p) => p.evaluate(() => { const b = document.getElementById('wmapClearBtn316'); return !!b && !b.hidden; });

harness(async ({ p, c, boot }) => {
  await p.evaluate((id) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', watchMap: true }));
    // a map with two seen stretches, so the Clear map chip has something to clear
    var seen = new Array(101).join('0').split(''); seen[2] = '1'; seen[3] = '1'; seen[40] = '1';
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { seen: seen.join(''), ts: Date.now() } }));
  }, VIDEO);
  await p.addInitScript(() => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (window.__vpRefuseVmem && String(k).indexOf('vp-vmem') === 0) { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return real.apply(this, arguments);
    };
  });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + VIDEO);
  await p.press('#linkInput', 'Enter');
  await p.waitForFunction(() => { const b = document.getElementById('wmapClearBtn316'); return b && !b.hidden; }, null, { timeout: 30000 })
    .catch(() => {});
  assert.ok(await chipShown(p), 'the Clear map chip never appeared for a video with a seeded watch map');

  // Refuse the store write the way a full or blocked store does.
  const storeBefore = await p.evaluate(() => { try { return localStorage.getItem('vp-vmem.v1') || ''; } catch (e) { return 'x'; } });
  await p.evaluate(() => { window.__vpRefuseVmem = true; });
  await p.click('#wmapClearBtn316');
  await new Promise((r) => setTimeout(r, 900));
  const refused = {
    chip: await chipShown(p),
    store: await p.evaluate(() => { try { return localStorage.getItem('vp-vmem.v1') || ''; } catch (e) { return 'x'; } }),
    toast: await toastText(p)
  };
  // The write was refused, so the store still holds the seen parts - and the map on screen must still show them.
  assert.strictEqual(refused.store, storeBefore, 'the guard failed to refuse the write: the store changed anyway');
  assert.ok(refused.chip, 'the write was refused and the store still holds the seen map, and the Clear map chip left as if the map had been cleared');
  assert.ok(!/Watch map cleared/.test(refused.toast), 'the write was refused and the app said "Watch map cleared": "' + refused.toast + '"');

  // Control: with the store working again the chip clears the map and says so.
  await p.evaluate(() => { window.__vpRefuseVmem = false; });
  await p.click('#wmapClearBtn316');
  await new Promise((r) => setTimeout(r, 800));
  const okToast = await toastText(p);
  const okStore = await p.evaluate(() => { try { return localStorage.getItem('vp-vmem.v1') || ''; } catch (e) { return 'x'; } });
  assert.ok(!(await chipShown(p)), 'with the store working the Clear map chip stayed after the map was cleared');
  assert.ok(/\"seen\":(null|\"0+\")/.test(okStore), 'with the store working the seen map was not cleared in the store: ' + okStore.slice(0, 120));
  console.log('PASS round14904: a refused clear keeps the map - chip stayed, store kept the seen map, then the working clear emptied it');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
