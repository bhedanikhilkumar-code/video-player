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

// 2. Typing in that box really does change the count the region announces.
const typed = await p.evaluate(() => {
  const i = document.getElementById('scFind');
  i.value = 'mute';
  i.dispatchEvent(new Event('input', { bubbles: true }));
  const c = document.getElementById('scFindCount');
  return { hidden: c.hasAttribute('hidden'), text: (c.textContent || '').trim() };
});
assert.equal(typed.hidden, false, 'the count stayed hidden after typing');
assert.match(typed.text, /Showing \d+ of \d+ shortcuts\./, 'the count region does not say what is left: ' + typed.text);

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
