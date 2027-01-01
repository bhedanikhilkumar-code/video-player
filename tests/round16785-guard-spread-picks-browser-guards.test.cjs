// GUARD-BUDGET: 150 s - it runs the spread script four times with --list, which prints the selection and runs no
// guard; the list is built from both test names now, so each run reads more history than it did (measured 81 s alone).
// Round 16785 (w5), from the first spread this tool ran: the eight oldest guards by git history were all fast unit
// tests and all eight were green, which says nothing about stale pins - those live in the browser guards, which boot
// the page and carry a fixture and a seed. --browser has to pick those, --unit the others, and --list has to show the
// choice without running anything, so the selection can be checked before a lane spends minutes on it.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

// Round 17253 (w29), from the fleet's recurring red: the spread keeps its "already run" skip list in the clone's git
// directory (scripts/guard-spread.sh, GUARD_SPREAD_STATE), so a lane that has used the tool - which the tool's own
// header tells it to do - reads "skipped N guard(s) that already ran in this clone" as the first line and gets a
// shorter selection, and this guard went red on a tree where nothing was wrong. The state is pointed at a fresh file
// so the guard measures the selection rules and not what this clone happens to have run.
const STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-spread-17253-'));
const STATE = path.join(STATE_DIR, 'state.tsv');
process.on('exit', () => { try { fs.rmSync(STATE_DIR, { recursive: true, force: true }); } catch (e) {} });

function spread(args) {
  const r = spawnSync('sh', ['scripts/guard-spread.sh'].concat(args),
    { cwd: ROOT, encoding: 'utf8', timeout: 60000, env: Object.assign({}, process.env, { GUARD_SPREAD_STATE: STATE }) });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

function selection(args, pattern, why) {
  const r = spread(args);
  const lines = r.out.trim().split('\n');
  assert.match(lines[0], new RegExp('would run \\d+ guard\\(s\\) matching ' + pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    why + ' - --list says what it would run and runs nothing, it said: ' + JSON.stringify(lines[0]));
  const files = lines.slice(1).filter(Boolean);
  assert.equal(files.length > 0, true, why + ' - it picked nothing: ' + JSON.stringify(r.out.slice(0, 200)));
  for (const f of files) {
    assert.match(f, pattern === 'tests/*.browser.cjs' ? /^tests\/.*\.(browser|test)\.cjs$/ : /^tests\/.*\.test\.cjs$/,
      why + ' - every file it picked belongs to the selection: ' + JSON.stringify(f));
    // Round 17027 (w5): the class comes from what the guard does, not from its name - a .test.cjs that requires the
    // harness boots the page and belongs to the browser slice, and the unit slice must hold none of them.
    const boots = /round538-harness|chromium\.launch\(/.test(require('node:fs').readFileSync(path.join(ROOT, f), 'utf8'));
    if (pattern === 'tests/*.browser.cjs') {
      assert.ok(/\.browser\.cjs$/.test(f) || boots, why + ' - a .test.cjs in the browser selection boots the page: ' + JSON.stringify(f));
    } else {
      assert.ok(!boots, why + ' - the unit selection holds no guard that boots the page: ' + JSON.stringify(f));
    }
  }
  return files;
}

const browser = selection(['5', '--browser', '--list'], 'tests/*.browser.cjs', '--browser picks the browser guards');
selection(['5', '--unit', '--list'], 'tests/*.test.cjs', '--unit picks the unit guards');
const dflt = selection(['5', '--list'], 'tests/*.test.cjs', 'the default selection is unchanged');

const weird = spread(['3', '--nonsense', '--list']);
assert.match(weird.out, /ignoring unknown argument '--nonsense'/,
  'an unknown argument is said out loud instead of being read as a mode: ' + JSON.stringify(weird.out.slice(0, 200)));
assert.equal(weird.code, 0, 'and it still exits 0: ' + weird.code);

console.log('PASS guard-spread-picks-browser-guards: ' + browser.length + ' browser guard(s), ' + dflt.length
  + ' unit guard(s) in the default selection, and --list runs nothing');
