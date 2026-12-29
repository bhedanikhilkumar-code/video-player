// GUARD-BUDGET: 420 s
// Round 16051 (w4): the saved language is read from the heading the app translates - #linkHeading - not from
// document.body.innerText. A whole-page read carries every inline script with it, so it could find Devanagari in
// code the page never shows; the heading is the page's own text, and with the saved language set to en it is Latin,
// so this assertion still fails when the language is not honoured.
// The same gap the library had, one store over: a vp-prefs.v1 that parses as JSON but is not an object was read as "no
// settings yet" - the app opened on defaults with no word - while a store that does not parse at all kept a copy and said
// so. The boot scan that walks every vp- store now treats a prefs value that is not a plain object as damage too: bytes
// copied under vp-corrupt-vp-prefs.v1, key dropped, defaults in its place, and the one sentence from the corrupt-store
// registry. This guard holds the durable facts, not the sentence's timing.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const bootWith = async (prefsRaw, seed) => {
    await p.evaluate(([v, s]) => {
      localStorage.clear();
      localStorage.setItem('vp-probe-sentinel', 'keep');
      if (s) localStorage.setItem('vp-library.v1', s);
      if (v !== null) localStorage.setItem('vp-prefs.v1', v);
    }, [prefsRaw, seed || null]);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
    await p.waitForTimeout(2000);
    return p.evaluate(() => ({
      copy: localStorage.getItem('vp-corrupt-vp-prefs.v1'),
      prefs: localStorage.getItem('vp-prefs.v1'),
      sentinel: localStorage.getItem('vp-probe-sentinel'),
      lang: document.documentElement.getAttribute('lang') || '',
      toast: (document.getElementById('vpToast') || {}).textContent ? document.getElementById('vpToast').textContent.replace(/\s+/g, ' ').trim().slice(0, 70) : '',
    }));
  };

  await boot();

  // 1. A string where the settings object should be.
  const asString = await bootWith('"just a string"');
  assert.equal(asString.copy, '"just a string"', 'the unreadable settings bytes are kept under vp-corrupt-vp-prefs.v1, got ' + JSON.stringify(asString.copy));
  assert.equal(asString.sentinel, 'keep', 'the rest of the device storage is untouched');
  const defaults = await p.evaluate(() => { try { const v = JSON.parse(localStorage.getItem('vp-prefs.v1') || 'null'); return !!v && typeof v === 'object' && !Array.isArray(v); } catch (e) { return false; } });
  assert.ok(defaults, 'the app starts from a settings object of its own rather than the unreadable value');

  // 2. An array is not a settings object either.
  const asArray = await bootWith('[1,2,3]');
  assert.equal(asArray.copy, '[1,2,3]', 'an array of settings is kept as damage too, got ' + JSON.stringify(asArray.copy));

  // 3. A healthy settings store is still read, without a word, and its language is honoured.
  const healthy = await bootWith(JSON.stringify({ lang: 'hi', theme: 'auto' }));
  assert.equal(healthy.copy, null, 'a readable settings store is not copied, got ' + JSON.stringify(healthy.copy));
  assert.ok(!/prefs|settings/i.test(healthy.toast), 'and raises no notice, got ' + JSON.stringify(healthy.toast));
  const hindi = await p.evaluate(() => /[\u0900-\u097F]/.test(((document.getElementById('linkHeading') || {}).textContent) || ''));
  assert.ok(hindi, 'the saved language is still honoured on a healthy store');

  // 4. The notice is a one-off, not a line on every load.
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 20000 });
  await p.waitForTimeout(2200);
  const again = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.ok(!/prefs|settings/i.test(again), 'the notice is said once, not on every load, got ' + JSON.stringify(again.slice(0, 60)));
  console.log('PASS a wrong-shaped settings store is copied and dropped; a healthy one is read and its language honoured');
});
