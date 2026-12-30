// Two Player rows named a setting but toggled it, so with the setting already on the same words promised
// the opposite of what the pick did: "Leave full screen when the video ends" turned it off, and
// "Per-video volume" turned per-video volume off. Each row now reads the words its own chip is showing,
// so the row and the chip agree and the pick reads as flipping a known state.
// Round 8407.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const boot = async (prefs) => {
    await p.evaluate((s) => localStorage.setItem('vp-prefs.v1', JSON.stringify(s)), prefs);
    await p.reload();
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(700);
  };
  const openPal = async (q) => {
    await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.open(); });
    await p.waitForTimeout(200);
    await p.fill('#vpPalIn', q);
    await p.waitForTimeout(350);
  };
  const closePal = async () => { await p.evaluate(() => { if (window.__vpPalette) window.__vpPalette.close(); }); await p.waitForTimeout(150); };
  const labels = () => p.evaluate(() => [...document.querySelectorAll('#vpPalList .vp-pal-item')]
    .map((d) => (d.getAttribute('aria-label') || d.textContent || '').replace(/[☆📌]/g, '').replace(/ - Pinned$/, '').trim()));
  const pickFirst = async () => {
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(420);
    return p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  };

  // 1. Off, the row says off, and picking it turns the setting on.
  await boot({ lang: 'en' });
  await openPal('leave full screen');
  assert.deepEqual(await labels(), ['Exit at end: off'], 'the exit-at-end row states the setting is off');
  let toast = await pickFirst();
  assert.match(toast, /Exit at end on/, 'picking it turns it on (' + toast + ')');
  let chip = await p.evaluate(() => (document.getElementById('fsExitBtn') || {}).textContent || '');
  assert.equal(chip, 'Exit at end: on', 'and the chip agrees (' + chip + ')');

  // 2. The same row, now on, says on - and picking it turns it off. This is the case that used to
  //    promise the opposite of what it did.
  await openPal('leave full screen');
  assert.deepEqual(await labels(), ['Exit at end: on'], 'reopened, the row states the setting is now on');
  toast = await pickFirst();
  assert.match(toast, /Exit at end off/, 'picking it turns it off (' + toast + ')');
  await closePal();

  // 3. The label after the pick reads the new state, not the old one.
  await openPal('leave full screen');
  assert.deepEqual(await labels(), ['Exit at end: off'], 'after the pick the row reads the state it left behind');
  await closePal();

  // 4. Per-video volume, the same shape in both directions.
  await boot({ lang: 'en', pvVol: true });
  await openPal('per-video volume');
  assert.deepEqual(await labels(), ['Per-video volume: on'], 'the volume row states per-video volume is on');
  toast = await pickFirst();
  assert.match(toast, /Per-video volume off/, 'picking it turns it off (' + toast + ')');
  await openPal('per-video volume');
  assert.deepEqual(await labels(), ['Per-video volume: off'], 'and the row reads off afterwards');
  toast = await pickFirst();
  assert.match(toast, /Per-video volume on/, 'picking it again turns it on (' + toast + ')');
  await closePal();

  // 5. The words that found the row before still find it, and it is still one row per name.
  await openPal('leave full screen');
  assert.equal((await labels()).length, 1, 'the descriptive words still find the exit-at-end row');
  await closePal();
  await openPal('per-video volume');
  assert.deepEqual(await labels(), ['Per-video volume: on'], 'and the volume row is listed once, not twice');

  assert.deepEqual(errors, []);
  console.log('PASS a setting row reads the state its chip is in, before and after the pick');
}).catch((e) => { console.error(e); process.exitCode = 1; });
