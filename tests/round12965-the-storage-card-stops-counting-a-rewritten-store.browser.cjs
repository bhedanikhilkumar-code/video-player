// Round 12965 (w3-storage): three entries on the storage card are written back by the app when it reloads, so clearing them
// frees no space - it only resets what they hold. The card must say so before the first tap, and must not count them as
// space a person can reclaim when it tells them they are nearly full.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const skipTour = async () => {
    await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^skip$/i.test((x.textContent || '').trim())); if (b) b.click(); });
    await p.waitForTimeout(500);
  };
  const cardText = () => p.evaluate(() => {
    const el = document.getElementById('storageHint298');
    const rows = document.getElementById('storageRows298');
    const rowFor = (k) => { const r = [...rows.querySelectorAll('div.row')].find(x => (x.textContent || '').includes(k)); return r ? r.textContent.trim() : null; };
    return { hint: el ? el.textContent.trim() : null, prefsRow: rowFor('vp-prefs.v1'), lpRow: rowFor('vp-lp.v1'), tipsRow: rowFor('vp-tips.v1'), tourRow: rowFor('vp-tour.v1') };
  });

  // Part A: a device that is nearly full only because of the store the app rewrites
  const seeded = await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', '{"lang":"en","langPick360":true,"lowFxHinted":true,"big":"' + 'x'.repeat(4250000) + '"}');
    localStorage.setItem('vp-lphist.v1', JSON.stringify({}));
    return (localStorage.getItem('vp-prefs.v1') || '').length;
  });
  await boot();
  await p.waitForTimeout(900);
  await skipTour();
  const a = await cardText();
  const rewritten = await p.evaluate(() => (localStorage.getItem('vp-prefs.v1') || '').length);
  assert.ok(seeded > 4000000, 'the store was seeded with bulk before the page loaded; it reads ' + seeded);
  assert.ok(rewritten < 5000, 'and the app wrote it back at its own size on boot, which is the fact the row states; it reads ' + rewritten);
  assert.ok(!/Nearly full/i.test(a.hint || ''), 'a device whose bulk is a store the app rewrites is not told to clear an entry to free space; the hint reads ' + JSON.stringify((a.hint || '').slice(0, 120)));
  assert.ok(/written back when the app reloads/i.test(a.hint || ''), 'and the hint says why; it reads ' + JSON.stringify((a.hint || '').slice(-160)));
  assert.ok(/frees nothing/i.test(a.prefsRow || ''), 'the Settings row says it frees nothing before the first tap; it reads ' + JSON.stringify(a.prefsRow));
  assert.ok(/frees nothing/i.test(a.lpRow || ''), 'and so does Player controls; it reads ' + JSON.stringify(a.lpRow));
  assert.ok(/frees nothing/i.test(a.tipsRow || ''), 'and the tip of the day; it reads ' + JSON.stringify(a.tipsRow));

  // Part B: the outcome, not the deleted key - set a preference, clear Settings, reload, read what actually happened
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({}));
  });
  await boot();
  await p.waitForTimeout(800);
  await skipTour();
  const set = await p.evaluate(() => {
    const el = document.getElementById('vol');
    if (!el) return { none: true };
    el.value = 55; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
    const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    return { volume: v.volume };
  });
  assert.equal(set.volume, 55, 'the preference was set through the UI before the clear; it reads ' + JSON.stringify(set));
  const before = await cardText();
  assert.ok(/frees nothing/i.test(before.prefsRow || ''), 'the row warned before the settings were lost; it reads ' + JSON.stringify(before.prefsRow));
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /vp-prefs\.v1/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(350);
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /vp-prefs\.v1/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(3500);
  const after = await p.evaluate(() => { const raw = localStorage.getItem('vp-prefs.v1'); const v = raw ? JSON.parse(raw) : {}; return { present: !!raw, chars: raw ? raw.length : 0, volume: v.volume }; });
  assert.ok(after.present, 'the store the app rewrites came back after the clear, which is why the row says it frees nothing');
  assert.ok(after.chars > 3000, 'and it came back at the size it was, not freed; it reads ' + after.chars + ' characters');
  assert.notEqual(after.volume, 55, 'while the preference the person set is gone; it reads ' + JSON.stringify(after.volume));
  assert.deepEqual(errors, []);
  console.log('PASS the card stops counting a rewritten store: hint ' + JSON.stringify((a.hint || '').slice(0, 40)) + '..., row ' + JSON.stringify((a.prefsRow || '').slice(0, 60)) + ', after the clear ' + after.chars + ' chars and volume ' + after.volume);
}).catch(error => { console.error(error); process.exitCode = 1; });
