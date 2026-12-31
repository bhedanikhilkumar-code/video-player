// GUARD-BUDGET: 20 s - it reads the test files as text; nothing is spawned and no browser is opened.
//
// Round 13639 (w6): a guard that boots the app from another lane's tree cannot pass anywhere else.
//
// Six guards written on 2026-12-23 hardcoded their app root as /tmp/vp and pulled playwright out of that tree's
// node_modules by absolute path.
// /tmp/vp is another lane's working tree. On any other box the server answers 404, the app never loads, __vpMainOk325
// never becomes true, and each guard waits its own 60 s and dies with a boot-flag timeout - which reads as a red guard
// rather than a broken fixture, so all six sat in the newest-120 sweep as reds. They would have failed in CI for the same
// reason: /tmp/vp does not exist there either.
//
// The rule this holds: a test boots the app from its own tree (path.resolve(__dirname, '..') or a harness that does),
// and requires playwright by name, not from an absolute node_modules path that only exists on the box that wrote it.
// Absolute paths for data - screenshots, fixtures, downloads - are fine and are not what this checks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const files = fs.readdirSync(path.join(ROOT, 'tests')).filter((n) => n.endsWith('.cjs'));

const absoluteModule = [];
const foreignRoot = [];
const SELF = path.basename(__filename);
for (const name of files) {
  if (name === SELF) continue;   // this guard's own source quotes both patterns on purpose
  const src = fs.readFileSync(path.join(ROOT, 'tests', name), 'utf8');
  // require('/abs/path/node_modules/thing') - a module resolved from a path outside this tree
  if (/require\(\s*['"]\/[^'"]*\/node_modules\//.test(src)) absoluteModule.push(name);
  // const ROOT='/somewhere' - an app root that is not derived from this file
  const m = src.match(/\bROOT\s*=\s*['"](\/[^'"]*)['"]/);
  // only an APP root matters here: a file that serves the page from somewhere. A scratch directory a node test makes for
  // itself is a different question and is not what this rule is about.
  if (m && !m[1].includes('__dirname') && /createServer/.test(src)) foreignRoot.push(name + ' -> ' + m[1]);
}

assert.deepEqual(absoluteModule, [],
  'a test requires a module from an absolute node_modules path, so it only runs on the box that wrote it: ' +
  absoluteModule.join(', '));
assert.deepEqual(foreignRoot, [],
  'a test boots the app from an absolute path rather than its own tree: ' + foreignRoot.join(', '));

console.log('every test resolves playwright by name and boots the app from its own tree: ' + files.length + ' files read');
