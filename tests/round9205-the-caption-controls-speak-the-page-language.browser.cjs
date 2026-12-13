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
//
// The row is read again after a switch at runtime, so a control that only ever sets its label at creation would
// read its first language here. What this does not say is which code repaints a label: a global pass that
// re-translates aria-labels runs on the same switch, so removing a module's own relang line does not make this
// fail. It proves the row is right after a switch, not that any one site is the reason.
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

  // The row is repainted on a language switch by the module's own relang function. Reading it again after a
  // switch at runtime is what a creation-time-only label fails, and that is the failure worth catching.
  await p.evaluate(() => window.__vpSetLangOnce('gu'));
  await p.waitForFunction(() => document.documentElement.lang === 'gu', null, { timeout: 30000 });
  await p.waitForTimeout(900);
  const switched = await p.evaluate(() => {
    const chip = (id) => { const el = document.getElementById(id); return el ? { text: el.textContent.replace(/\s+/g, ' ').trim(), aria: el.getAttribute('aria-label') } : null; };
    const sizes = document.getElementById('lpSubSizes');
    return {
      size: sizes ? sizes.textContent.replace(/\s+/g, ' ').trim() : '',
      minus: chip('lpSubMinus05'), minus5: chip('lpSubMinus5'), plus5: chip('lpSubPlus5'),
    };
  });
  assert.ok(/[\u0A80-\u0AFF]/.test(switched.size) && !/[A-Za-z]{3,}/.test(switched.size),
    'the size chips are Gujarati after the switch (' + switched.size + ')');
  [['lpSubMinus05', switched.minus], ['lpSubMinus5', switched.minus5], ['lpSubPlus5', switched.plus5]].forEach(([id, got]) => {
    assert.ok(got, id + ' is on the row after the switch');
    assert.ok(/[\u0A80-\u0AFF]/.test(got.aria || ''), id + ' speaks Gujarati after the switch, not the language it was created in (' + (got.aria || 'no label') + ')');
  });

  assert.deepEqual(errors, []);
  console.log('PASS the caption controls are in the page language, visible and spoken, and again after a switch');
}).catch((e) => { console.error(e); process.exitCode = 1; });
