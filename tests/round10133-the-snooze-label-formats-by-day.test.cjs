// Round 10133: the snoozed row's label named only a date, so an hour's snooze taken at 8:50 read "back Thu, Dec 17" - today.
// This is the source-shape half of the round (the rendered-text guard for the label lands alongside it): the row builder must
// choose between a time and a date by whether the snooze ends today, and must still use the same sentence for both.
// Round 10134: it reads the page through tests/page-source.cjs, the page as a browser assembles it, so the day the inline
// extraction lands this guard keeps measuring the script instead of a page with no script in it.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();
assert.ok(src.length > 1000, 'the page assembles with the scripts it names');
assert.match(src, /toDateString\(\) === new Date\(\)\.toDateString\(\)/, 'the label asks whether the snooze ends today');
assert.match(src, /toLocaleTimeString\(locSn, \{ hour: "numeric", minute: "2-digit" \}\)/, 'and names the time when it does');
assert.match(src, /toLocaleDateString\(locSn, \{ weekday: "short", day: "numeric", month: "short" \}\)/, 'keeping the weekday and date for a later day');
assert.match(src, /T\("Snoozed - back"\)/, 'with the sentence unchanged');
console.log('PASS the snooze label picks a time for today and a date for later');
