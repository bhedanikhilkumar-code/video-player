// Round 12413: the two silent resume-record removals left in the app - the mark-watched chip and the video-finished
// save - are safe only because a saved position whose history row is watched is dropped when the page loads: showResume
// returns before the Continue card is offered. Measured on the tip with the removal refused: the record stayed, the card
// stayed hidden (the video is playing, so it is never on screen in that state), and on the next open the record was gone
// and the card was still hidden. This pin keeps that rule in place, because two sites nobody checks depend on it.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();
const at = src.indexOf('function showResume()');
assert.ok(at > 0, 'the load-time Continue-card check is still in the page');
const body = src.slice(at, at + 4000);
const offered = body.indexOf('resumeRec = r;');
assert.ok(offered > 0, 'showResume still decides what to offer before it offers it');
const before = body.slice(0, offered);
assert.match(before, /findIn\(lib\.hist,\s*r\.id\)/, 'the saved position is matched against its history row before the card is offered');
assert.match(before, /\.done === true/, 'a history row the library calls watched is the test');
assert.match(before, /\breturn;/, 'and the card is not offered at all in that case');
console.log('PASS a saved position whose history row is watched is never offered as Continue');
