// Round 14977 (downloader): a pasted batch that asks for a picture from a link that has none says so, and queues nothing for it.
//
// The bulk "Queue video" press opens each pasted link before it queues it, and it queued the row whatever the answer held. A SoundCloud
// track - every format sound - therefore went into the queue as a video download, which the server must refuse: the person got a row
// that failed instead of being told the link has no picture, one row per link in the batch. The card's own video buttons already read
// the answer (round 14913, actionsFor686); the batch reads the same answer now and counts the skip in its own sentence.
//
// Three claims, three proofs, in node without a browser:
//   1. the batch asks the same question the card asks, on the answer it just opened;
//   2. it counts a link with no picture and moves on instead of queueing a row for it;
//   3. the count reaches a sentence a person can read, with the {n} row the other skip counts already use.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(dir).filter((f) => /^app-2\.[0-9a-f]{10}\.js$/.test(f))[0];
const a1 = fs.readdirSync(dir).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle && a1, 'the two bundles are where this test expects them');
const card = fs.readFileSync(path.join(dir, bundle), 'utf8');
const dict = fs.readFileSync(path.join(dir, a1), 'utf8');

const at = card.indexOf('$("dlQAllBtn").addEventListener');
assert.ok(at > 0, 'the bulk queue press is where this test expects it');
const body = card.slice(at, at + 9000);

assert.match(body, /!actionsFor686\(r\)\.video/, 'the batch asks the same question the card asks, on the answer it opened: ' + JSON.stringify(body.match(/actionsFor686\(r\)[^;]*/) || null));
assert.match(body, /noPic686\+\+/, 'and counts a link with no picture instead of queueing a row for it');
assert.match(body, /if \(noPic686\) toast/, 'and the count is read again when the batch finishes');
assert.match(dict, /TR_MSG\["Skipped \{n\} link\(s\) with no picture to save\."\]/, 'with a sentence of its own, in the {n} shape the other skip counts use');

const fnSrc = card.match(/function actionsFor686\(info\) \{[\s\S]*?\n  \}/);
assert.ok(fnSrc, 'the deciding function is still there');
const actionsFor = new Function(fnSrc[0] + ' return actionsFor686;')();
assert.equal(actionsFor({ formats: [{ kind: 'audio' }] }).video, false, 'a song is a link with no picture');
assert.equal(actionsFor({ formats: [{ kind: 'video+audio' }] }).video, true, 'a clip is not');

console.log('ok - a batch that asks for a picture from a link with none counts it and says so instead of queueing a row that must fail');
