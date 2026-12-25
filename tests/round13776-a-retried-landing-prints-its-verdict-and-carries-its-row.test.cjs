// Round 13776 (w12), from 13770: the conflict-retry path is the path most landings take on a busy tree, and it had three holes.
// It printed no fast-merge verdict line (the line only sat on the first-attempt path), it carried no ledger row (the re-apply
// resets the tree and nothing wrote the row again), and it ended with a false ABORT - "reached the end of main() without a
// commit and a merge" - after printing LANDED with a sha that is on main. 13770 is the instance: merge 9bbfed39, no row, exit 9.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const LAND = path.join(root, 'scripts', 'land.py');
const src = fs.readFileSync(LAND, 'utf8');

// 1. the verdict line prints once, on whichever path merged - driven against the landed copy
const probe = spawnSync('python3', ['-c', `
import importlib.util, io, contextlib, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    m.print_fast_merge_line()
    m.print_fast_merge_line()
out = buf.getvalue()
m._FAST['printed'] = False
m.FAST_MERGE = False
buf2 = io.StringIO()
with contextlib.redirect_stdout(buf2):
    m.print_fast_merge_line()
print(json.dumps({"twice": out, "off": buf2.getvalue()}))
`], { encoding: 'utf8', env: Object.assign({}, process.env, { VP_FAST_MERGE: '1', VP_LAND_REEXEC: '1' }) });
assert.equal(probe.status, 0, 'the landed land.py loads: ' + (probe.stderr || '').slice(0, 300));
const out = JSON.parse(probe.stdout.trim().split('\n').pop());
assert.equal(out.twice.trim().split('\n').length, 1, 'the verdict prints once however many paths reach it: ' + JSON.stringify(out.twice));
assert.match(out.twice, /^land: fast merge verdict=/, 'and it is the verdict line: ' + out.twice);
assert.equal(out.off, '', 'a landing without the flag prints nothing');

// 2. the proof path records the merge before it says LANDED, so the end-of-main check cannot call a real merge a lost one
const proofSection = src.indexOf('# 4. The proof.');
assert.ok(proofSection > 0, 'the proof section is where a landing says LANDED');
const proofAt = src.indexOf("print('LANDED commit=", proofSection);
const recordAt = src.lastIndexOf("_PHASE['merged'] = True", proofAt);
assert.ok(recordAt > 0 && recordAt < proofAt, 'the merge is recorded on the proof path, before LANDED is printed');
const requireAt = src.indexOf('def require_merged(args):');
assert.ok(src.slice(requireAt, requireAt + 900).includes("if _PHASE.get('merged'):"), 'and that is what require_merged reads');

// 3. the retry path writes the row again and carries it, because the re-apply reset the tree that had it
const retryAt = src.indexOf('for attempt in (1, 2):');
const pushAt = src.indexOf('sha, pr, title, _stack_shas = push_and_merge(plan[\'base\'], files2, delete2, patches2)', retryAt);
assert.ok(retryAt > 0 && pushAt > retryAt, 'the retry loop commits through push_and_merge');
const between = src.slice(retryAt, pushAt);
assert.match(between, /record_in_ledger\(root, _number/, 'the retry writes the row again after the re-apply');
assert.match(between, /if LEDGER not in files2/, 'and adds the ledger to the list that commit carries');

console.log('PASS a retried landing prints its verdict once, records its merge, and carries its row');
