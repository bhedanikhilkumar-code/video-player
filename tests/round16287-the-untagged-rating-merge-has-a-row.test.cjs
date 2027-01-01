// Round 16287 (w11): the untagged rating merge has its row in rounds/needs-tag.md.
//
// Round 16233 merged as 86e468fc carrying 207.7.0, and the tag v207.7 went to another merge (cc78a9af), so nothing
// names 207.7.0. rounds/needs-tag.md is where a merge with no tag of its own is recorded, and it had no row for it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const file = path.join(__dirname, '..', 'rounds', 'needs-tag.md');
const text = fs.readFileSync(file, 'utf8');
const rows = text.split('\n').filter((l) => l.trim().startsWith('|'));

// Round NNNN (w5), from the w2 red list: the row this guard asks for must not exist. Round 16652's rule in scripts/land.py
// ("a merge whose tag is on origin is not recorded as owing one") makes a row honest only when the version nothing names is
// really unnamed. v207.7 is on origin and points at cc78a9af, and 86e468fc is one of its ancestors, so 207.7.0 shipped from
// a merge that contains this one. The claim the guard keeps: this merge's version is named somewhere - by a row here, or by
// the tag that carries it.
const row = rows.find((l) => /\|\s*16233\s*\|/.test(l));

if (row) {
  assert.ok(/\|\s*v207\.7\s*\|/.test(row), 'the row names the tag it owes: ' + row);
  assert.ok(/\|\s*207\.7\.0\s*\|/.test(row), 'and the version: ' + row);
  assert.ok(row.indexOf('86e468fc') !== -1, 'and the merge that carries it: ' + row);
} else {
  const git = (args) => execFileSync('git', args, { cwd: path.join(__dirname, '..'), encoding: 'utf8' }).trim();
  let tag = '';
  try { tag = git(['rev-parse', '--verify', '-q', 'v207.7^{commit}']); } catch (e) { tag = ''; }
  assert.ok(tag, 'no row for 16233, so the tag that names 207.7.0 has to be here: ' + rows.length + ' rows');
  const version = git(['show', tag + ':package.json']).match(/"version":\s*"([^"]+)"/)[1];
  assert.equal(version, '207.7.0', 'the tag v207.7 has to carry 207.7.0');
  let carries = true;
  try { git(['merge-base', '--is-ancestor', '86e468fc', tag]); } catch (e) { carries = false; }
  assert.ok(carries, 'and the merge that carries the version has to be inside it: v207.7 -> ' + tag.slice(0, 8));
}

console.log('PASS the rating merge\'s version is named, by its row or by the tag that carries it');
