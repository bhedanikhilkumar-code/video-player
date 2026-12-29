// The same gap in three more stores: vp-offline-links.v1 (the links saved while offline), vp-restorepoints.v1 (the
// restore points) and vp-pal-pins.v1 (the palette picks) each parse as JSON but are read as "nothing saved yet" when
// they hold anything but a plain object - the saved links, restore points and palette picks vanished from the app with
// no word - while a store that does not parse at all kept a copy and said so. The boot scan now treats those three as damage too: bytes copied
// under vp-corrupt-<key>, key dropped, an empty map in its place, and the one sentence from the corrupt-store
// registry. The guard holds the durable facts, not the sentence's timing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const KEYS = ['vp-offline-links.v1', 'vp-restorepoints.v1', 'vp-pal-pins.v1'];
  const bootWith = async (key, raw) => {
    await p.evaluate(([k, v]) => {
      localStorage.clear();
      localStorage.setItem('vp-probe-sentinel', 'keep');
      if (v !== null) localStorage.setItem(k, v);
    }, [key, raw]);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.waitForTimeout(1500);
    return p.evaluate((k) => ({
      copy: localStorage.getItem('vp-corrupt-' + k),
      sentinel: localStorage.getItem('vp-probe-sentinel'),
      toast: (document.getElementById('vpToast') || {}).textContent ? document.getElementById('vpToast').textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '',
    }), key);
  };
  const shapeOk = (k) => p.evaluate((key) => {
    const raw = localStorage.getItem(key);
    if (raw === null) return true;
    try { const v = JSON.parse(raw); return !!v && typeof v === 'object' && !Array.isArray(v); } catch (e) { return false; }
  }, k);

  await boot();

  // 1. A string where each of the three maps should be.
  for (const k of KEYS) {
    const r = await bootWith(k, '"just a string"');
    assert.equal(r.copy, '"just a string"', 'the unreadable bytes of ' + k + ' are kept under vp-corrupt-' + k + ', got ' + JSON.stringify(r.copy));
    assert.equal(r.sentinel, 'keep', 'the rest of the device storage is untouched for ' + k);
    assert.ok(await shapeOk(k), 'the app starts from a map of its own for ' + k + ' rather than the unreadable value');
  }

  // 2. An array is not a map either - one of the three, to hold the rule rather than the count.
  const asArray = await bootWith('vp-offline-links.v1', '[1,2,3]');
  assert.equal(asArray.copy, '[1,2,3]', 'an array of offline links is kept as damage too, got ' + JSON.stringify(asArray.copy));

  // 3. A healthy store is still read, is not copied, and raises no notice.
  const good = await bootWith('vp-offline-links.v1', JSON.stringify({ 'probe.mp4': 'https://example.invalid/x' }));
  assert.equal(good.copy, null, 'a readable store is not copied, got ' + JSON.stringify(good.copy));
  assert.ok(!/recovered/i.test(good.toast), 'and raises no notice, got ' + JSON.stringify(good.toast));

  // 4. The notice is a one-off, not a line on every load.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  const again = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(!/recovered/i.test(again), 'the notice is said once, not on every load, got ' + JSON.stringify(again.slice(0, 60)));

  console.log('PASS a wrong-shaped offline-links, restore-points or palette-pins store is copied and dropped; a healthy one is left alone');
});
