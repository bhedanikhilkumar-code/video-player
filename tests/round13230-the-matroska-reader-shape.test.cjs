// Round 13230 (w11): the shape of the Matroska reader, read from the tree in under a second. The browser guard that reads
// a real .mkv ships in the same commit and runs by hand on the merged tip.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
assert.ok(/window\.vpMkvRead = async function/.test(src), 'the reader is in the page');
assert.ok(/window\.vpMkvParamSets = function/.test(src), 'the parameter-set reader is in the page');
assert.ok(/0x63A2/.test(src), 'the reader looks for CodecPrivate, where Matroska keeps the parameter sets');
assert.ok(/V_MPEGH\/ISO\/HEVC|HEVC\|AVC/.test(src) || /HEVC\|AVC/.test(src), 'it names the video track by codec id');
assert.ok(fs.existsSync(path.join(root, 'tests/round13230-the-matroska-reader.browser.cjs')), 'the browser guard ships');
console.log('round13230 shape: the reader, the CodecPrivate path and the guard are in the tree');
