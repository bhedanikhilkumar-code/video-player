// Round 9800 (w2): marking one video watched said "Marked 1 videos as watched up to this row."
//
// The sentence is built with a placeholder - T("Marked {n} videos as watched up to this row").replace("{n}", n) - and the
// plural sweep only reads counts joined to a string with "+", so this shape was never swept. The app's own rule elsewhere
// is to pick a singular sentence when the count is one; this row had no singular to pick.
//
// The static half proves the branch exists and that the singular row carries both translations; the browser half is the
// check that the plural path still says what it said.
const test = require('./round538-harness.cjs');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

const appFiles = fs.readdirSync(root).filter((f) => /^app-[0-9]+\.[0-9a-f]+\.js$/.test(f)).sort();
const src = appFiles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');

const site = src.match(/toastUndo\(T\(([^;]{0,220})?Marked[^;]{0,220}\)/);
if (!site) throw new Error('the "Marked ... as watched" toast is not where this round left it - re-read the row before trusting this guard');
if (!/changed\.length === 1/.test(site[0])) {
  throw new Error('the watched-up-to toast has no singular branch, so one row still reads "1 videos": ' + JSON.stringify(site[0].slice(0, 120)));
}
if (!/"Marked 1 video as watched up to this row": \[/.test(src)) {
  throw new Error('the singular sentence has no translation row, so Hindi and Gujarati would fall back to English');
}
console.log('PASS one watched video is said in the singular, with its own translations');
