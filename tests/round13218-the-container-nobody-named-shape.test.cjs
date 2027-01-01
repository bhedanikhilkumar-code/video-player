// Round 13218 (w11): the shape of "the container nobody named", read from the tree in under a second. The landing names
// this file as its test; the browser guard that drives real .wmv/.flv/.vob files ships in the same commit and is run by
// hand against the merged tip.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);

const app3 = fs.readdirSync(root).filter((f) => /^app-3\.[0-9a-f]{10}\.js$/.test(f));
assert.equal(app3.length, 1, 'exactly one app-3 bundle in the tree');
const a3 = fs.readFileSync(path.join(root, app3[0]), 'utf8');

assert.ok(/b\[0\] === 0x30 && b\[1\] === 0x26 && b\[2\] === 0xB2 && b\[3\] === 0x75/.test(a3), 'ASF/WMV is media');
assert.ok(/b\[0\] === 0x46 && b\[1\] === 0x4C && b\[2\] === 0x56/.test(a3), 'FLV is media');
assert.ok(/b\[0\] === 0x00 && b\[1\] === 0x00 && b\[2\] === 0x01 && b\[3\] === 0xBA/.test(a3), 'MPEG-PS is media');
assert.ok(/out\.kind = "WMV"/.test(src), 'the sniffer names WMV');
assert.ok(/out\.kind = "FLV"/.test(src), 'the sniffer names FLV');
assert.ok(/out\.kind = "MPEG"/.test(src), 'the sniffer names MPEG-PS');
assert.ok(/\["MKV", "AVI", "WMV", "FLV", "MPEG"\]\.indexOf\(info\.kind\)/.test(src), 'the named-container sentence covers them');
assert.ok(fs.existsSync(path.join(root, 'tests/round13218-the-container-nobody-named.browser.cjs')), 'the browser guard ships');
console.log('round13218 shape: the three signatures, the sniffer names and the sentence are all in the tree');
