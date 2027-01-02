// Round 11520 (w2): the MP3 quality choice is one set of numbers written in four places - the chips a person taps, the
// two places that decide whether a saved choice is still valid, and the sentence the server's bad_quality answer turns
// into. Nothing tied them together, so adding a chip, or dropping one, could leave the refusal naming a bitrate the
// buttons no longer offer while every guard stayed green.
//
// This is a pin, not a fix: it holds today's agreement. Measured against the live free server on 2026-12-18, the three
// bitrates these lists name are the ones it accepts (128, 192 and 320 each answer 200 with a task id; 999 answers 400
// bad_quality), so the sentence and the server agree today too.
const assert = require('node:assert/strict');
const pageSource = require('./page-source.cjs');

const page = pageSource();
const rows = (page.match(/": \[\s*"/g) || []).length;
assert.ok(rows > 3000, 'premise: the assembled page carries the dictionary rows (' + rows + ' found)');

const sortN = (a) => a.sort((x, y) => Number(x) - Number(y));
const quoted = (s) => sortN([...new Set((String(s).match(/"(\d{2,3})"/g) || []).map((q) => q.replace(/"/g, '')))]);
const withK = (s) => sortN([...new Set((String(s).match(/(\d{2,3})k/g) || []).map((q) => q.replace(/k$/, '')))]);

const chips = page.match(/\[([^\]]*)\]\.forEach\(function \(q\)/);
assert.ok(chips, 'premise: the quality chips are still built from one list');
const chipSet = quoted(chips[1]);
assert.ok(chipSet.length >= 2, 'premise: the chip list names more than one bitrate: ' + chips[1]);

const saved = page.match(/var q0_536 = localStorage\.getItem\("vp-dl-mp3q"\);([^\n]{0,200})/);
assert.ok(saved, 'premise: the saved choice is still validated on load');
assert.deepEqual(quoted(saved[1]), chipSet,
  'the saved choice accepts exactly the bitrates the chips offer: saved ' + JSON.stringify(quoted(saved[1])) + ', chips ' + JSON.stringify(chipSet));

const listener = page.match(/\[([^\]]*)\]\.indexOf\(value\) >= 0/);
assert.ok(listener, 'premise: another tab\'s choice is still validated');
assert.deepEqual(quoted(listener[1]), chipSet,
  'another tab\'s choice accepts exactly the bitrates the chips offer: listener ' + JSON.stringify(quoted(listener[1])) + ', chips ' + JSON.stringify(chipSet));

const sentence = page.match(/That MP3 quality is not available\. Pick ([^.]+)\./);
assert.ok(sentence, 'premise: the bad_quality sentence is still there');
assert.deepEqual(withK(sentence[1]), chipSet,
  'the refusal names exactly the bitrates the chips offer: sentence ' + JSON.stringify(withK(sentence[1])) + ', chips ' + JSON.stringify(chipSet));
