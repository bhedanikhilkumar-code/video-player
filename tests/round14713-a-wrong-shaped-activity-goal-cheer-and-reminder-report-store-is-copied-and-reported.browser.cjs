// The same gap in three more stores, each with a shape of its own: vp-activity.v1 (the activity log) and
// vp-remind517.v1 (the reminder report) hold a JSON array, and vp-goal-cheer.v1 (the goal celebration) holds a raw key
// string. A value of any other shape was read as "nothing saved yet" - the log, the celebration and the report gone
// from the app with no word - while a store that does not parse at all kept a copy and said so. The boot scan now
// treats those three as damage too: bytes copied under vp-corrupt-<key>, key dropped, the store's own default in its
// place, and the one sentence from the corrupt-store registry. The guard holds the durable facts, not the sentence's
// timing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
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
    if (key === 'vp-goal-cheer.v1') return raw.indexOf(':') > 0;
    try { return Array.isArray(JSON.parse(raw)); } catch (e) { return false; }
  }, k);

  await boot();

  // 1. The wrong shape in each of the three: an object where an array belongs, an object where the raw key string belongs.
  const WRONG = {
    'vp-activity.v1': '{"probe.mp4":1}',
    'vp-remind517.v1': '{"rows":[]}',
    'vp-goal-cheer.v1': '{"cheered":"2026-12-27"}',
  };
  for (const k of Object.keys(WRONG)) {
    const r = await bootWith(k, WRONG[k]);
    assert.equal(r.copy, WRONG[k], 'the unreadable bytes of ' + k + ' are kept under vp-corrupt-' + k + ', got ' + JSON.stringify(r.copy));
    assert.equal(r.sentinel, 'keep', 'the rest of the device storage is untouched for ' + k);
    assert.ok(await shapeOk(k), 'the app starts from its own default for ' + k + ' rather than the unreadable value');
  }

  // 2. Each store's own healthy shape is read as it always was: an array of rows, an empty array, a raw key string.
  const HEALTHY = {
    'vp-activity.v1': '[{"id":1}]',
    'vp-remind517.v1': '[]',
    'vp-goal-cheer.v1': '2026-12-27:goal',
  };
  for (const k of Object.keys(HEALTHY)) {
    const r = await bootWith(k, HEALTHY[k]);
    assert.equal(r.copy, null, 'a healthy ' + k + ' is not copied, got ' + JSON.stringify(r.copy));
    assert.ok(!/recovered/i.test(r.toast), 'and raises no notice for ' + k + ', got ' + JSON.stringify(r.toast));
  }

  // 3. The notice is a one-off, not a line on every load.
  await bootWith('vp-remind517.v1', '{"rows":[]}');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  const again = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(!/recovered/i.test(again), 'the notice is said once, not on every load, got ' + JSON.stringify(again.slice(0, 60)));

  console.log('PASS a wrong-shaped activity log, goal celebration or reminder report is copied and dropped; each store\'s healthy shape is left alone');
});
