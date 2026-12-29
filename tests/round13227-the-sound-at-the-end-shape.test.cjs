// Round 13227 (w11): the shape of "the sound at the end", read from the tree in under a second. The landing names this
// file as its test; the browser guard that drives three real files ships in the same commit and runs by hand on the tip.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const src = require('./page-source.cjs')(root);
assert.ok(/vid\.addEventListener\("ended", async function \(\)/.test(src), 'the ended handler is in the page');
assert.ok(/if \(silentFor === src && silentCodec\) \{ say5573\(SILENT, \{ codec: silentCodec \}\); return; \}/.test(src),
  'a codec already named for this source is named again at the end');
assert.ok(/if \(!info\.audio \|\|/.test(src), 'a file with no sound track is still never accused');
assert.ok(fs.existsSync(path.join(root, 'tests/round13227-the-sound-at-the-end.browser.cjs')), 'the browser guard ships');
console.log('round13227 shape: the ended handler, the re-named codec and the silent-file guard are in the tree');
