// Run: node tests/round12414-the-replace-undos-keep-what-was-queued-since.test.cjs
// NEEDLES: both counts below are read off the shape of the line, not the name of a helper - the capture is `var
// repl12414N = <helper>(` and the undo is `vpReplaceUndo12414(snap, sp, sa, repl12414N)`, and the helper in the first
// was renamed vpAddedSince12414 -> vpAddedSincePEND in a round this pin did not follow. Nothing here is pinned by a
// helper's name; if a shape stops matching, source-needles throws with the shape instead of returning zero.
// The replace-the-queue family: fourteen undos that put a previous queue back now keep anything queued since, appended
// at the end. This is a count pin: fourteen captures, fourteen filtering undos, and the helper still writing the queue
// order as it placed it. No guard drives a replace path - the lane note says so.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const needles = require('./source-needles.cjs');
const src = needles.bundleSource();
// Round 12553 (w3): the shape of the line, not the name of the helper it calls. A rename moved this pin to zero on a
// page that still has all fourteen captures, which reads as fourteen lost guards and was none.
const captures = needles.countMatching(src, /var repl12414\d+ = [A-Za-z_$][\w$.]*\(/);
const undos = needles.countMatching(src, /vpReplaceUndo12414\(snap\w*, sp\w*, sa\w*, repl12414\d+\)/);
assert.equal(captures, 14, 'fourteen replace sites record what they put in: ' + captures);
assert.equal(undos, 14, 'fourteen replace undos append what was queued since: ' + undos);
assert.match(src, /function vpReplaceUndo12414\(snapshot, sp, sa, added\)/, 'the helper is still there');
// Round 12844 (w19): the counts above prove every site takes a capture and every site calls the undo, and neither reads
// which capture the undo is handed. A copy-pasted site that passes another site's capture still counts fourteen, while its
// undo appends the rows queued since a different replace and the rows queued since its own are lost. No guard drives a
// replace path, so nothing else looks at this.
const caps = [];
const capRe = /var (repl12414\d+) = [A-Za-z_$][\w$.]*\(/g;
let cm;
while ((cm = capRe.exec(src))) caps.push({ name: cm[1], at: cm.index });
const calls = [];
const callRe = /vpReplaceUndo12414\(([^)]*)\)/g;
let km;
while ((km = callRe.exec(src))) calls.push({ args: km[1], at: km.index });
const crossed = [];
caps.forEach(function (c) {
  const next = calls.filter(function (k) { return k.at > c.at; })[0];
  const arg = next ? (next.args.split(',')[3] || '').trim() : '';
  if (arg !== c.name) crossed.push(c.name + ' -> ' + (arg || '(none)'));
});
assert.deepEqual(crossed, [], 'each replace undo appends the rows its own site captured: ' + JSON.stringify(crossed));
console.log('replace undos that keep what was queued since: ' + undos + ' sites');
