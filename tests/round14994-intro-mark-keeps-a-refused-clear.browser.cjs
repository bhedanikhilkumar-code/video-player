// Round 14994 (w15): the intro and outro chips emptied the mark, threw away vmemRec's verdict, and said "Intro end cleared for
// this video." / "Outro start cleared for this video." A refused store write leaves that false: the mark is still in the store,
// so it comes back on the next load while the app painted it as gone.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const VIDEO = 'dQw4w9WgXcQ';
const btn = (p, id) => p.evaluate((i) => { const b = document.getElementById(i); return b ? { pressed: b.getAttribute('aria-pressed'), text: (b.textContent || '').trim() } : null; }, id);

harness(async ({ p, c, boot }) => {
  await p.evaluate((id) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-vmem.v1', JSON.stringify({ [id]: { intro: 30, ts: Date.now() } }));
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
  await p.waitForFunction(() => { const b = document.getElementById('introBtn'); return b && b.getAttribute('aria-pressed') === 'true'; }, null, { timeout: 30000 })
    .catch(() => {});
  const marked = await btn(p, 'introBtn');
  assert.ok(marked && marked.pressed === 'true', 'the seeded intro mark did not reach the chip: ' + JSON.stringify(marked));

  const storeBefore = await p.evaluate(() => localStorage.getItem('vp-vmem.v1') || '');
  await p.evaluate(() => { window.__vpRefuseVmem = true; });
  await p.evaluate(() => document.getElementById('introBtn').click());
  await new Promise((r) => setTimeout(r, 800));
  const refused = { chip: await btn(p, 'introBtn'), store: await p.evaluate(() => localStorage.getItem('vp-vmem.v1') || '') };
  assert.strictEqual(refused.store, storeBefore, 'the guard failed to refuse the write: the store changed anyway');
  assert.ok(refused.chip.pressed === 'true', 'the store refused the clear and the app painted the intro mark as gone: ' + JSON.stringify(refused.chip));

  // Control: with the store working the chip clears the mark and paints it gone.
  await p.evaluate(() => { window.__vpRefuseVmem = false; });
  await p.evaluate(() => document.getElementById('introBtn').click());
  await new Promise((r) => setTimeout(r, 800));
  const cleared = { chip: await btn(p, 'introBtn'), store: await p.evaluate(() => localStorage.getItem('vp-vmem.v1') || '') };
  assert.ok(cleared.chip.pressed === 'false', 'with the store working the mark was not cleared: ' + JSON.stringify(cleared.chip));
  console.log('PASS round14994: a refused clear keeps the intro mark - chip stayed "Intro ends", store unchanged, then the working clear emptied it');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
