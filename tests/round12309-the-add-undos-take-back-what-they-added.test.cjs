// The adds family (round PENDING): ten undos take back a queue add. Each action records the rows it added while it runs and
// the undo filters on that, so a row another tab queued since survives. This file is a count pin, not a per-site rule: it
// says ten sites carry the pair and that no add undo goes back to writing a snapshot. No guard drives an add path, and the
// lane note says so - that is a weaker claim than rounds 12302 and 12306 got, where a site was driven in a browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.equal(bundle.length, 1, 'exactly one app bundle names itself: ' + JSON.stringify(bundle));
const src = fs.readFileSync(path.join(root, bundle[0]), 'utf8');

const captures = (src.match(/var addedPEND\d+ = vpAddedSincePEND\(/g) || []).length;
const undos = (src.match(/vpUndoAddPEND\(addedPEND\d+\)/g) || []).length;
assert.equal(captures, 10, 'ten add sites record what they added: ' + captures);
assert.equal(undos, 10, 'ten add undos filter on what they added: ' + undos);
assert.match(src, /function vpAddedSincePEND\(snapshot\)/, 'the capture helper is still there');
assert.match(src, /function vpUndoAddPEND\(added\)/, 'the undo helper is still there');
assert.match(src, /vpQueueOrderWrite11240\(lib\.queue\);\n    libBase7472 = libSnap7472\(\);/,
  'the add undo still writes the queue order as it placed it, which is what keeps a restored row from losing to a newer one');

console.log('add undos that take back exactly what they added: ' + undos + ' sites');
