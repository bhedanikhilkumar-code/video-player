// GUARD-BUDGET: 30 s
// Round 14864 (w13), from main and four duplicate versions in one night (116.3.0, 117.0.0, 117.3.0, 117.5.0): accepting a
// version reserves it.
//
// A tree that already carried the number the rule derives was accepted and returned with no ref, so the number was never
// reserved - and the next lane to derive it got the same one. That is the whole of tonight's duplicates.
//
// The guard drives that reservation on a repo of its own, both ways a lane meets it: the number is free (it must be claimed),
// and the number is already taken (the landing must move to the next free one and write it into the tree, so the commit and
// the ref agree).
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14864-'));
const driver = path.join(dir, 'drive.py');
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '117.6.0' }, null, 2) + '\n');
fs.writeFileSync(driver, [
  'import sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  "land.token = lambda: 'probe-token'",
  "land._number = 99591",
  "land._lane = 'w13'",
  'case = sys.argv[1]',
  'claimed = []',
  'def fake_claim(tok, root, number, lane, why=""):',
  '    claimed.append(number)',
  "land.claim_version = fake_claim",
  "land.version_is_taken = (lambda root, tok, v: False) if case == 'free' else (lambda root, tok, v: True)",
  "land.next_version = lambda root, tok: 'v117.7'",
  'got = land.reserve_accepted_version(' + JSON.stringify(dir) + ", 'base', '117.6.0')",
  "print('GOT', got, 'CLAIMED', claimed)",
  ''
].join('\n'));

// 1. The number is free: accepting it must reserve it.
const free = execFileSync('python3', [driver, 'free'], { encoding: 'utf8' });
assert.match(free, /CLAIMED \[99591\]/,
  'a version the tree already carries must be claimed as soon as the landing accepts it - without the ref, the next lane to '
  + 'derive the same number is given it too, which is how 117.0.0 landed twice. The probe said: ' + free.trim());
assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version, '117.6.0',
  'and a free number is kept, not bumped');

// 2. The number is already taken: the landing must move to the next free one and write it, so the commit carries what the
//    ref reserves.
const taken = execFileSync('python3', [driver, 'taken'], { encoding: 'utf8' });
assert.match(taken, /GOT v117\.7/,
  'a number already published or allocated must not be accepted: the landing takes the next free one. The probe said: '
  + taken.trim());
assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version, '117.7.0',
  'and the tree must carry that next number, or the commit and the ref disagree and the tag is cut on a number nobody holds');

console.log('ok - accepting a version reserves it, and a taken number moves the landing to the next free one');
