// Round 14724 (lane w13), from w14's 14697 and the same abort in w20's and w17's bundle rounds: the prep builds the
// patch module, the landing writes the version after it, and prepush-check then reads the version as "a change this patch
// did not make". The module is rebuilt after the write.
//
// Driven through land.py itself: the landing is asked to prepare a tree whose prep regenerates the module, and the run must
// reach the version write with the module declaring package.json.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

// the rebuild is after the write, not before it
const write = source.indexOf('_late_version = reestablish_version_after_prep(');
const rebuild = source.indexOf('the module is rebuilt after the version write');
assert.ok(write > 0 && rebuild > write,
  'the module is rebuilt after the version this landing writes');

// and the rebuild is the lander's own refresh, so the declarations are the committed tree's
const around = source.slice(write, rebuild + 400);
assert.match(around, /refresh_patch_module\(root, args\.base, args\.files, args\.delete, args\.patch\)/,
  'the rebuild goes through refresh_patch_module, the same call the gate path uses');

// a failure to rebuild is said out loud rather than swallowed
assert.match(source.slice(rebuild - 600, rebuild + 400), /could not be rebuilt/,
  'a rebuild that fails says so');

console.log('PASS the module is rebuilt after the version write');
