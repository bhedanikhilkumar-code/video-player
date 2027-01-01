// GUARD-BUDGET: 40 s
// Round w13: the stand-in can move main under a running landing.
//
// A guard that proves what a landing does when origin/main moves during the gate needs main to move while the landing runs. The
// stand-in answered one sha for the whole call, so a guard could only stage a move that had already happened before the landing
// started - and the landing then re-applied onto the new tip at once and gated a consistent tree, which is not the case that
// costs lanes their work.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const STUB = path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py');
const probe = [
  'import importlib.util, os, sys',
  'spec = importlib.util.spec_from_file_location("stub", sys.argv[1])',
  'stub = importlib.util.module_from_spec(spec); spec.loader.exec_module(stub)',
  'if not hasattr(stub, "main_sha"):',
  '    print("ADVANCE-MISSING")',
  '    raise SystemExit(0)',
  'print("FIRST %s" % stub.main_sha())',
  'print("SECOND %s" % stub.main_sha())',
  'print("THIRD %s" % stub.main_sha())',
  ''
].join('\n');
const moved = 'f'.repeat(40), before = 'a'.repeat(40);
const out = spawnSync('python3', ['-c', probe, STUB], { encoding: 'utf8', timeout: 30000,
  env: { ...process.env, VP_LAND_API_STUB_MAIN: before, VP_LAND_API_STUB_MAIN_ADVANCE: moved,
    VP_LAND_API_STUB_MAIN_ADVANCE_AFTER: '1' } });
const said = String(out.stdout || '') + String(out.stderr || '');
assert.ok(!/ADVANCE-MISSING/.test(said),
  'the stand-in must be able to move main under a running landing - without it a guard can only stage a move that already '
  + 'happened before the landing started, which is not the case that costs lanes their work');
assert.match(said, new RegExp('FIRST ' + before), 'the first read answers the old main: ' + said);
assert.match(said, new RegExp('SECOND ' + moved), 'and after that main has moved: ' + said);
assert.match(said, new RegExp('THIRD ' + moved), 'and it stays moved: ' + said);

console.log('ok - the stand-in moves main under a running landing');
