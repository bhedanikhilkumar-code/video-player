// The adds family (round 12914): ten undos take back a queue add. Each action records the rows it added while it runs and
// the undo filters on that, so a row another tab queued since survives.
//
// What this file proves, and what it does not. It proves ten sites carry the pair, that no add undo goes back to writing a
// snapshot, and - since round 12914 - that each site's undo is handed the capture that site took, not another site's. That last
// one is what a count cannot see: hand one undo another site's list and it takes back rows it never added while leaving the
// ones it did, with the count still at ten. What it still does not prove is behaviour: no guard drives an add path, so a
// helper that filtered wrongly would pass this. That is a weaker claim than rounds 12302 and 12306 got, where a site was
// driven in a browser, and it is written here so the next person trusts the header rather than reading the count as
// completeness.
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
// Round 12914 (w19): the counts above prove every add site records what it added and every undo is handed a capture. Neither
// reads WHICH capture, so a site handed another site's list still counts ten while its undo takes back rows it never added
// and leaves the ones it did. No guard drives an add path - this pin's own header says so - and no other test mentions
// these names, so nothing else looks at it.
const caps = [];
const capRe = /var (addedPEND\d+) = vpAddedSincePEND\(/g;
let cm;
while ((cm = capRe.exec(src))) caps.push({ name: cm[1], at: cm.index });
const calls = [];
const callRe = /vpUndoAddPEND\((addedPEND\d+)\)/g;
let km;
while ((km = callRe.exec(src))) calls.push({ name: km[1], at: km.index });
const crossed = [];
caps.forEach(function (c) {
  const next = calls.filter(function (k) { return k.at > c.at; })[0];
  if (!next || next.name !== c.name) crossed.push(c.name + ' -> ' + (next ? next.name : '(none)'));
});
assert.deepEqual(crossed, [], 'each add undo takes back the rows its own site added: ' + JSON.stringify(crossed));

console.log('add undos that take back exactly what they added: ' + undos + ' sites');
