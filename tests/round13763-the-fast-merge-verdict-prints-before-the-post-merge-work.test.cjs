// Round 13763 (w12): every landing that used VP_FAST_MERGE=1 tonight was cut at the shell wall after the merge, so the line
// saying whether the base the gate proved was still the live tip was the one line nobody saw - 13405's verdict had to be
// reconstructed from the lock's commit time and the merge's first parent. The line is now printed beside the proof line, before
// the release, the claim release, the audit and the branch delete.
//
// Driven against the landed copy of scripts/land.py, not through a landing: a landing runs origin/main's land.py, so a round
// cannot demonstrate its own change. The order assertion is a source-order check, and it says so - the behaviour it stands for
// (this line survives a cut) is what the next landing with the flag will show.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const os = require('node:os');

const root = path.join(__dirname, '..');
const LAND = path.join(root, 'scripts', 'land.py');
const src = fs.readFileSync(LAND, 'utf8');

// 1. the line itself, driven through the landed copy
const probe = spawnSync('python3', ['-c', `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({
  "merge": m.fast_merge_line("merge", "abcdef1234567", "abcdef1234567", 3.2, 51.7),
  "cannot": m.fast_merge_line("cannot-compare", "abcdef1234567", "", None, 12.0),
  "default": m._FAST,
  "flag": m.FAST_MERGE,
}))
`], { encoding: 'utf8', env: Object.assign({}, process.env, { VP_FAST_MERGE: '0', VP_LAND_REEXEC: '1' }) });
assert.equal(probe.status, 0, 'the landed land.py loads: ' + (probe.stderr || '').slice(0, 300));
const out = JSON.parse(probe.stdout.trim().split('\n').pop());
assert.match(out.merge, /^land: fast merge verdict=merge gate-base=abcdef12 live=abcdef12 lock-wait=3s wall=51s$/, 'the match line names all five facts: ' + out.merge);
assert.match(out.cannot, /verdict=cannot-compare gate-base=abcdef12 live=none lock-wait=n\/a wall=12s/, 'a fallback reads as itself, with no lock wait: ' + out.cannot);
assert.equal(out.default.verdict, 'off', 'with the fast path switched off the record starts at off, so a landing never claims a verdict');
assert.equal(out.flag, false, 'and VP_FAST_MERGE=0 is the kill switch back to the one-piece landing');

// 1b. the same file with the flag set: the record starts at not-contended, which is a different fact from off (round 13771)
const withFlag = spawnSync('python3', ['-c', `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({"record": m._FAST, "flag": m.FAST_MERGE}))
`], { encoding: 'utf8', env: Object.assign({}, process.env, { VP_FAST_MERGE: '1', VP_LAND_REEXEC: '1' }) });
assert.equal(withFlag.status, 0, 'the landed land.py loads with the flag set: ' + (withFlag.stderr || '').slice(0, 300));
const flagged = JSON.parse(withFlag.stdout.trim().split('\n').pop());
assert.equal(flagged.flag, true, 'the flag is read from the environment');
assert.equal(flagged.record.verdict, 'not-contended', 'a flag-on landing that never enters the fast path says not-contended, not off');
assert.match(out.merge, /verdict=merge/, 'and the two real outcomes are unchanged');

// 2. the line is printed when the merge returns, not at the end: the print sits after the proof line and before the release
const proofAt = src.indexOf('print(merge_line(');
const verdictAt = src.indexOf('print(fast_merge_line(');
const releaseAt = src.indexOf('maybe_publish_release(tok, merge[\'sha\'], args.files)');
assert.ok(proofAt > 0 && verdictAt > proofAt, 'the verdict is printed after the proof line');
assert.ok(releaseAt > verdictAt, 'and before the release, which is the first thing a cut call loses');
const between = src.slice(proofAt, verdictAt);
assert.match(between, /FAST_MERGE/, 'and only when the flag is on, so a landing without it prints nothing extra');

console.log('PASS the fast-merge verdict prints beside the proof line, before the post-merge work');
