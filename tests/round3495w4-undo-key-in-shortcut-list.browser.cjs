const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3495: round 3494 added Alt+Z to undo what the live note offers, and the note's chip names
// the key - but the app's own shortcut list, the one place a person looks a key up, did not have a
// row for it. It does now, in all three languages, and the ? sheet copies the same list.

await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(1600);

const row = () => p.evaluate(() => {
  const li = document.querySelector('#scBox #sc57');
  return li ? li.textContent.replace(/\s+/g, ' ').trim() : null;
});

// 1. The row is in the shortcut list and says what the key does.
const en = await row();
assert.ok(en, 'the shortcut list has no row for Alt+Z');
assert.match(en, /Alt\+Z/, 'the row does not name the key: ' + en);
assert.match(en, /undo/i, 'the row does not say what the key does: ' + en);

// 2. The ? sheet is built from that list, so the key is in there too.
await p.keyboard.press('?');
await p.waitForTimeout(400);
const sheet = await p.evaluate(() => {
  const ov = document.getElementById('scHelpOverlay');
  if (!ov || ov.hidden) return { open: false };
  const li = ov.querySelector('#sc57');
  return { open: true, text: li ? li.textContent.replace(/\s+/g, ' ').trim() : null };
});
assert.ok(sheet.open, 'pressing ? did not open the shortcut sheet with no video open');
assert.ok(sheet.text && /Alt\+Z/.test(sheet.text), 'the ? sheet does not list Alt+Z: ' + sheet.text);
await p.keyboard.press('Escape');
await p.waitForTimeout(300);

// 3. The row follows the app's language, like every other row in the list.
const hindi = await p.evaluate(async () => {
  if (window.__vpSetLangOnce) window.__vpSetLangOnce('hi');
  await new Promise(r => setTimeout(r, 1600));
  const li = document.querySelector('#scBox #sc57');
  return li ? li.textContent.replace(/\s+/g, ' ').trim() : null;
});
assert.ok(hindi && /Alt\+Z/.test(hindi), 'the Hindi row does not name the key: ' + hindi);
assert.ok(hindi && /[\u0900-\u097F]/.test(hindi), 'the row stayed English in a Hindi app: ' + hindi);

await p.reload({ waitUntil: 'domcontentloaded' });
await p.waitForTimeout(1500);
const gujarati = await p.evaluate(async () => {
  if (window.__vpSetLangOnce) window.__vpSetLangOnce('gu');
  await new Promise(r => setTimeout(r, 1600));
  const li = document.querySelector('#scBox #sc57');
  return li ? li.textContent.replace(/\s+/g, ' ').trim() : null;
});
assert.ok(gujarati && /Alt\+Z/.test(gujarati), 'the Gujarati row does not name the key: ' + gujarati);
assert.ok(gujarati && /[\u0A80-\u0AFF]/.test(gujarati), 'the row stayed English in a Gujarati app: ' + gujarati);

assert.deepEqual(errors, []);
console.log('PASS: the app\'s shortcut list and the ? sheet both list Alt+Z for undoing what a note offered, in English, Hindi and Gujarati.');
});
