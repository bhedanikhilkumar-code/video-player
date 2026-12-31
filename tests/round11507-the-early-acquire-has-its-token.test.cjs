// Round 11507 (worker 4), from main: 11506 acquired the landing lock above the line that builds the token, so every lane's
// landing died with UnboundLocalError at `acquire_lock(tok, args.branch)` before any lock, commit or push. This pins the
// contract that broke: the token is built inside the early block, above the acquire, and that block runs before the prep.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const early = src.indexOf('if _contends and not args.check_only and not args.gate_only and not args.from_gate:');
const acq = src.indexOf('acquire_lock(tok, args.branch, root=root, units=_units)');
const tokline = early > 0 ? src.indexOf('tok = token()', early) : -1;
const prep = src.indexOf("print('land: running --prep before the first attempt");
assert.ok(early > 0, 'the early lock block is there');
assert.ok(acq > early, 'the acquire is inside the early block: ' + early + ' < ' + acq);
assert.ok(tokline > early && tokline < acq, 'the token is built inside that block, above the acquire: ' + tokline + ' < ' + acq);
assert.ok(early < prep, 'and the whole block runs before the prep: ' + early + ' < ' + prep);
console.log('PASS the early acquire has its token above it (token ' + tokline + ' < acquire ' + acq + ' < prep ' + prep + ')');
