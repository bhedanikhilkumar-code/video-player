// Round 9205: the caption controls are in the page's language, visible text and spoken label both.
//
// The caption row grew a control at a time over a year - size, background, font, position, the sync chips, the
// readout, the two shortcut chips above the player - and each round translated its own label. Nothing checked
// the row as a whole, so a control added without a translation would sit in English between two Hindi ones and
// be found by a person reading the card, not by a test.
//
// This asks the row: on a Hindi page, no control carries an English word in its visible text, and every control
// that shows a compact value also carries a spoken label. The declared list holds the units that stay Latin
// because they are units.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const row = await p.evaluate(() => {
    const ids = ['subSizeBtn329', 'subTopBtn329', 'lpSubSizes', 'lpSubBgs', 'lpSubFont356', 'lpSubPos356', 'lpSubSyncLab', 'lpSubSync'];
    const parts = [];
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      parts.push({ id, text: el.textContent.replace(/\s+/g, ' ').trim() });
      el.querySelectorAll('button').forEach((b, i) => parts.push({
        id: id + ' button ' + (i + 1), text: b.textContent.replace(/\s+/g, ' ').trim(), aria: b.getAttribute('aria-label'),
      }));
    });
    return parts;
  });
  assert.ok(row.length > 10, 'the caption controls were found (' + row.length + ')');

  // Units stay Latin: "s" in the sync chips and "%" in a size. Anything else Latin is a control nobody
  // translated, and the message names it rather than counting it.
  const UNIT = new Set(['s', 'S']);
  const english = [];
  row.forEach((part) => {
    (part.text.match(/[A-Za-z]+/g) || []).forEach((w) => { if (!UNIT.has(w)) english.push(part.id + ' = "' + part.text + '"'); });
  });
  assert.deepEqual(english, [], 'no caption control is left in English: ' + english.join(' | '));

  // A control whose visible text is a value rather than a name still has to say what it does out loud.
  const silent = row.filter((part) => /button/.test(part.id) && /^[^A-Za-z\u0900-\u097F]*$/.test(part.text) && !part.aria);
  assert.deepEqual(silent.map((s) => s.id), [], 'a control with a bare value carries a spoken label: ' + silent.map((s) => s.id).join(', '));

  assert.deepEqual(errors, []);
  console.log('PASS the caption controls are in the page language, visible and spoken');
}).catch((e) => { console.error(e); process.exitCode = 1; });
