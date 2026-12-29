// The third store with the same gap: a vp-lp.v1 ("Player controls") that parses as JSON but is not a plain object was read
// as "no saved controls yet" - the player came up on its defaults with no word - while a store that does not parse at all
// kept a copy and said so. The boot scan now treats a vp-lp.v1 that is not a plain object as damage too: bytes copied under
// vp-corrupt-vp-lp.v1, key dropped, defaults in its place, and the one sentence from the corrupt-store registry. The guard
// holds the durable facts, not the sentence's timing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const bootWith = async (lpRaw) => {
    await p.evaluate((v) => {
      localStorage.clear();
      localStorage.setItem('vp-probe-sentinel', 'keep');
      if (v !== null) localStorage.setItem('vp-lp.v1', v);
    }, lpRaw);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.waitForTimeout(2000);
    return p.evaluate(() => ({
      copy: localStorage.getItem('vp-corrupt-vp-lp.v1'),
      lp: localStorage.getItem('vp-lp.v1'),
      sentinel: localStorage.getItem('vp-probe-sentinel'),
      toast: (document.getElementById('vpToast') || {}).textContent ? document.getElementById('vpToast').textContent.replace(/\s+/g, ' ').trim().slice(0, 70) : '',
    }));
  };

  await boot();

  // 1. A string where the player-controls object should be.
  const asString = await bootWith('"just a string"');
  assert.equal(asString.copy, '"just a string"', 'the unreadable player-controls bytes are kept under vp-corrupt-vp-lp.v1, got ' + JSON.stringify(asString.copy));
  assert.equal(asString.sentinel, 'keep', 'the rest of the device storage is untouched');
  const defaults = await p.evaluate(() => { try { const v = JSON.parse(localStorage.getItem('vp-lp.v1') || 'null'); return !!v && typeof v === 'object' && !Array.isArray(v); } catch (e) { return false; } });
  assert.ok(defaults, 'the player starts from a controls object of its own rather than the unreadable value');

  // 2. An array is not a controls object either.
  const asArray = await bootWith('[1,2,3]');
  assert.equal(asArray.copy, '[1,2,3]', 'an array of player controls is kept as damage too, got ' + JSON.stringify(asArray.copy));

  // 3. A healthy store is still read, without a word, and its bytes are left alone.
  const good = JSON.stringify({ rate: 1.25 });
  const healthy = await bootWith(good);
  assert.equal(healthy.copy, null, 'a readable player-controls store is not copied, got ' + JSON.stringify(healthy.copy));
  assert.ok(!/player controls|saved/i.test(healthy.toast), 'and raises no notice, got ' + JSON.stringify(healthy.toast));
  const kept = await p.evaluate(() => { try { const v = JSON.parse(localStorage.getItem('vp-lp.v1') || 'null'); return v && typeof v === 'object' ? v : null; } catch (e) { return null; } });
  assert.ok(kept && kept.rate === 1.25, 'the healthy store keeps the value it carried, got ' + JSON.stringify(kept));

  // 4. The notice is a one-off, not a line on every load.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(2200);
  const again = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(!/player controls/i.test(again), 'the notice is said once, not on every load, got ' + JSON.stringify(again.slice(0, 60)));
  console.log('PASS a wrong-shaped player-controls store is copied and dropped; a healthy one is left alone');
});
