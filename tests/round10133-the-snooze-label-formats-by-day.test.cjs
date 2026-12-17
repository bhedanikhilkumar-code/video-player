// Round 10133: the snoozed row's label named only a date, so an hour's snooze taken at 8:50 read "back Thu, Dec 17" - today.
// This is the source-shape half of the round (the browser guard for the rendered text lands right after): the row builder
// must choose between a time and a date by whether the snooze ends today, and must still use the same sentence for both.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const names = page.match(/app-[0-9]+\.[0-9a-f]{10}\.js/g) || [];
const src = names.map(n => fs.readFileSync(path.join(root, n), 'utf8')).join('\n');
assert.ok(src.length > 1000, 'the page names the scripts it loads');
assert.match(src, /toDateString\(\) === new Date\(\)\.toDateString\(\)/, 'the label asks whether the snooze ends today');
assert.match(src, /toLocaleTimeString\(locSn, \{ hour: "numeric", minute: "2-digit" \}\)/, 'and names the time when it does');
assert.match(src, /toLocaleDateString\(locSn, \{ weekday: "short", day: "numeric", month: "short" \}\)/, 'keeping the weekday and date for a later day');
assert.match(src, /T\("Snoozed - back"\)/, 'with the sentence unchanged');
console.log('PASS the snooze label picks a time for today and a date for later');
