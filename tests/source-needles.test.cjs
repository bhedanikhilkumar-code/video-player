// Run: node tests/source-needles.test.cjs
// NEEDLES: this file tests the needle rule itself, so it pins no page content - every shape below is applied to strings
// written here.
const assert = require('node:assert/strict');
const n = require('./source-needles.cjs');

// A shape that matches nothing throws with the shape in the message. This is the whole point: a rename must read as
// "no line matches this shape", never as a count of zero that looks like a lost guard.
assert.throws(function () { n.helpersMatching('var a = one();', /var b\d+ = ([A-Za-z_$][\w$.]*)\(/); },
  /no line matches this shape/);

// The same shape finds the helper whatever it is called, which is what a rename cannot break.
const renamed = 'var repl124141 = vpAddedSince12414(snap);\nvar repl124142 = vpAddedSincePEND(snap);';
assert.deepEqual(n.helpersMatching(renamed, /var repl12414\d+ = ([A-Za-z_$][\w$.]*)\(/), ['vpAddedSince12414', 'vpAddedSincePEND']);

// assignments reads the variable and the helper off any call line, so a guard can ask "what was assigned here".
const found = n.assignments('var ok = saveLib(); renderLib(); var snap = other(1);');
assert.deepEqual(found.map(function (a) { return a.variable + '=' + a.helper; }), ['ok=saveLib', 'snap=other']);

// A converted file declares what it resolves and what it still pins, at the top.
assert.match(n.declaration('round12414-the-replace-undos-keep-what-was-queued-since.test.cjs'), /not the name of a helper/);

console.log('source-needles: a shape that matches nothing throws, a renamed helper still resolves, and the rule is declared');
