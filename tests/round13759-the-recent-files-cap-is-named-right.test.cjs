// GUARD-BUDGET: 25 s - one source sweep and a handful of vm runs of the cap function.
//
// Round 13759 (w3-storage): the recent files list has had a cap function since round 395 - histCapMax395() returns the person's
// own choice (20, 50, 100 or 200) or HIST_MAX when they have not chosen - and the restore summary types 40 instead. So a person
// who imports a backup over a full list is told "Not added because the recent files list is full at 40", a number the app never
// enforces: the default is 20 and the choices are 20/50/100/200. The line reads the function now.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('./page-source.cjs')();

const typed = [...html.matchAll(/"Not added because the recent files list is full at \{n\}: "\)\.replace\("\{n\}",\s*([^)]*\)?)/g)]
  .map((m) => m[1].trim());
assert.equal(typed.length, 1, 'the recent files restore line is in the page once: ' + typed.length);
assert.match(typed[0], /^histCapMax395\(\)/, 'the restore line names the cap the list enforces, not a number: ' + typed[0]);

const start = html.indexOf('function histCapMax395(');
assert(start >= 0, 'the cap function is in the page');
let i = html.indexOf('{', start), depth = 0, end = -1;
for (; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') { depth--; if (depth === 0) { end = i + 1; break; } }
}
assert(end > start, 'and its body is closed');
const SRC = html.slice(start, end);
const histMax = Number((html.match(/HIST_MAX\s*=\s*(\d+)/) || [])[1]);
assert.ok(histMax > 0, 'the default cap is a number: ' + histMax);

function capFor(choice) {
  const box = { prefs: {}, HIST_MAX: histMax };
  if (choice !== undefined) box.prefs.histCap395 = choice;
  return vm.runInNewContext('(' + SRC + ')()', box);
}
assert.equal(capFor(undefined), histMax, 'with no choice the list keeps its default of ' + histMax);
for (const choice of [20, 50, 100, 200]) {
  assert.equal(capFor(choice), choice, 'a person who chose ' + choice + ' is told ' + choice);
}
assert.equal(capFor(37), histMax, 'and a stored value the app does not offer falls back to the default, not to 37');

console.log('PASS the recent files restore line names the cap the list enforces (' + histMax
  + ' by default, or the person\'s own 20/50/100/200) instead of typing 40');
