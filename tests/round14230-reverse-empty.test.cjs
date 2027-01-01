// Round 14230 (w11): an empty playlist is not told it has one video.
//
// Reverse order refuses whenever the list is under two, with the sentence "A playlist with one video has no order to
// reverse." - so a playlist holding nothing was told about one video. The app already answers an empty playlist with
// "No videos in this playlist yet." wherever it needs to (plQueueNext202), and Reverse now gives that answer first.
//
// Mutation check: take the empty check out and the first assertion goes red; move it below the one-video sentence and
// the second one does.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const ONE = 'if (pl.items.length < 2) { plSay(T("A playlist with one video has no order to reverse.")); return; }';
const EMPTY = 'if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }';

const at = html.indexOf(ONE);
assert.ok(at > 0, 'the one-video refusal is where this test expects it');
const head = html.lastIndexOf('btn(T("Reverse order")', at);
assert.ok(head > 0, 'and it still hangs off Reverse order');
const slice = html.slice(head, at + ONE.length);
assert.ok(slice.indexOf(EMPTY) >= 0, 'Reverse order answers an empty playlist before it counts to two');
assert.ok(slice.indexOf(EMPTY) < slice.indexOf(ONE), 'and that answer comes before the one-video sentence');

// the sentence it reuses is the app's own, with both languages
const row = html.indexOf('"No videos in this playlist yet.": [');
assert.ok(row > 0, 'the empty answer has its own row');
const quoted = html.slice(row, html.indexOf(']', row)).match(/"([^"]*)"/g).slice(1).map((q) => q.slice(1, -1));
assert.match(quoted[0], /[\u0900-\u097F]/, 'the Hindi row is Hindi: ' + quoted[0]);
assert.match(quoted[1], /[\u0A80-\u0AFF]/, 'the Gujarati row is Gujarati: ' + quoted[1]);

// the other surface that already answered this way is untouched
assert.ok(html.indexOf('function plQueueNext202(pl) { if (!pl.items.length) { plSay(T("No videos in this playlist yet.")); return; }') > 0,
  'queueing an empty playlist still answers the same way');

console.log('PASS an empty playlist is told it has no videos, not that it has one');
