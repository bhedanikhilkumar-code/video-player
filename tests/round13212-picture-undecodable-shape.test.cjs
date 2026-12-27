// Round 13212 (w11): the shape of "the picture that cannot be decoded", read from the tree in under a second.
// The landing names this file as its test; the browser test that drives real files ships in the same commit and is run
// by hand against the merged tip, because a 42 s browser guard cannot run twice inside a landing's call.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
const KEY = "This file's picture can't be played here - its video format is not supported by this browser. The sound still plays.";

assert.ok(src.includes('id="round13212-picture-undecodable"'), 'the round block is in the page');
assert.ok(src.includes('T("' + KEY + '")'), 'the line is painted through T(), so the language switch reaches it');
assert.ok(src.includes('(mp3|m4a|aac|flac|ogg|oga|opus|wav|weba)'), 'an audio file, which has no picture by design, is exempt');

const dicts = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.equal(dicts.length, 1, 'exactly one app-1 bundle in the tree');
const dict = fs.readFileSync(path.join(root, dicts[0]), 'utf8');
const row = dict.match(new RegExp('TR_MSG\\["' + KEY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"\\] = \\[([^\\]]*)\\]'));
assert.ok(row, 'the dictionary carries a row for the sentence');
assert.ok(/[\u0900-\u097F]/.test(row[1]), 'the Hindi cell is Devanagari');
assert.ok(/[\u0A80-\u0AFF]/.test(row[1]), 'the Gujarati cell is Gujarati');

assert.ok(fs.existsSync(path.join(root, 'tests/round13212-the-picture-that-cannot-be-decoded.browser.cjs')),
  'the browser test that drives real files ships in this commit');
console.log('round13212 shape: the sentence, its two rows, the audio exemption and the browser test are all in the tree');
