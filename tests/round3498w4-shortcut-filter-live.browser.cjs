const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3498: both shortcut filters count what is left as you type, and the note that says nothing
// matched, and none of the four was a live region - so a screen reader user typing in the box was
// told nothing at all while the list under it shrank. They are polite live regions now.

await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(1700);

const attrs = sel => p.evaluate(s => {
  const el = document.querySelector(s);
  if (!el) return null;
  return { role: el.getAttribute('role'), live: el.getAttribute('aria-live'), hidden: el.hasAttribute('hidden'), text: (el.textContent || '').trim() };
}, sel);

// 1. The list's own box, in the settings panel.
const panelCount = await attrs('#scFindCount');
const panelEmpty = await attrs('#scFindEmpty');
assert.ok(panelCount && panelEmpty, 'the shortcut list\'s filter boxes are on the page');
assert.equal(panelCount.role, 'status', 'the list filter\'s count is not a status region');
assert.equal(panelCount.live, 'polite', 'the list filter\'s count is not announced politely');
assert.equal(panelEmpty.role, 'status', 'the list filter\'s "no match" note is not a status region');
assert.equal(panelEmpty.live, 'polite', 'the list filter\'s "no match" note is not announced politely');

// 2. Typing in that box really does change the count the region announces - and the number it
// announces is the number of rows the list is actually showing, not just a sentence that looks
// right. Round 9199 (w2) gave a single match its own sentence ("Showing one of 64 shortcuts."),
// which the old "Showing \d+ of \d+" regex could not read, so it failed on a list that was correct.
const countLine = (word) => p.evaluate((q) => {
  const i = document.getElementById('scFind');
  i.value = q;
  i.dispatchEvent(new Event('input', { bubbles: true }));
  const c = document.getElementById('scFindCount');
  const box = document.getElementById('scBox');
  const mine = document.getElementById('xkList280');
  const rows = Array.prototype.slice.call(box.querySelectorAll('ul li'));
  const keys = mine ? Array.prototype.slice.call(mine.children) : [];
  return {
    hidden: c.hasAttribute('hidden'),
    text: (c.textContent || '').trim(),
    shown: rows.filter((li) => !li.hidden).length + keys.filter((k) => !k.hidden).length,
    total: rows.length + keys.length
  };
}, word);
const readCount = (r) => {
  const m = r.text.match(/^Showing (one|\d+) of (\d+) shortcuts?\.$/);
  assert.ok(m, 'the count region does not say what is left: ' + r.text);
  return { shown: m[1] === 'one' ? 1 : Number(m[1]), total: Number(m[2]) };
};

const typed = await countLine('mute');
assert.equal(typed.hidden, false, 'the count stayed hidden after typing');
const one = readCount(typed);
assert.equal(one.shown, typed.shown, 'the count says ' + one.shown + ' but ' + typed.shown + ' rows are showing: ' + typed.text);
assert.equal(one.total, typed.total, 'the count says ' + one.total + ' in the list but it holds ' + typed.total + ': ' + typed.text);
assert.equal(typed.shown, 1, 'the word "mute" no longer matches exactly one shortcut, so the single-match sentence is no longer covered');

// The other sentence, for a word that matches more than one row.
const many = await countLine('volume');
const manyCount = readCount(many);
assert.ok(many.shown > 1, 'the word "volume" no longer matches several shortcuts, so the many-match sentence is no longer covered');
assert.equal(manyCount.shown, many.shown, 'the count says ' + manyCount.shown + ' but ' + many.shown + ' rows are showing: ' + many.text);
assert.equal(manyCount.total, many.total, 'the count says ' + manyCount.total + ' in the list but it holds ' + many.total + ': ' + many.text);

// 3. The sheet's own box, which is a separate filter inside the modal.
await p.evaluate(() => {
  const i = document.getElementById('scFind');
  i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true }));
});
await p.keyboard.press('?');
await p.waitForTimeout(600);
const sheetCount = await attrs('#scSheetFindCount');
const sheetNone = await attrs('#scSheetFindNone');
assert.ok(sheetCount && sheetNone, 'the sheet\'s filter boxes are there');
assert.equal(sheetCount.role, 'status', 'the sheet filter\'s count is not a status region');
assert.equal(sheetCount.live, 'polite', 'the sheet filter\'s count is not announced politely');
assert.equal(sheetNone.role, 'status', 'the sheet filter\'s "no match" note is not a status region');
assert.equal(sheetNone.live, 'polite', 'the sheet filter\'s "no match" note is not announced politely');

// 4. A word nothing matches brings up the note, and it is the live one that changes.
const none = await p.evaluate(() => {
  const i = document.getElementById('scSheetFind');
  i.value = 'zzzz';
  i.dispatchEvent(new Event('input', { bubbles: true }));
  const n = document.getElementById('scSheetFindNone');
  return { hidden: n.hasAttribute('hidden'), text: (n.textContent || '').trim() };
});
assert.equal(none.hidden, false, 'the sheet said nothing when nothing matched');
assert.ok(none.text.length > 4, 'the "no match" note has no words in it');

assert.deepEqual(errors, []);
console.log('PASS: both shortcut filters announce how many rows are left and say when nothing matches, in the settings list and in the sheet.');
});
