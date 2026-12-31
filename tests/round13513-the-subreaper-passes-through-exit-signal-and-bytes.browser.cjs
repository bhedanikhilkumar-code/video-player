// Round 13513 (w4): the subreaper wrapper must be invisible to a guard except for the zombies it collects.
//
// A wrapper that swallowed an exit code, turned a killed run into a clean exit, or moved a byte of output would make every
// guard green, so this drives the real path - the harness's own re-exec at load - against four fixtures and checks what the
// parent sees. The escape hatch and the fallback are checked too, because a wrapper nobody can turn off, or one that
// disappears silently on a box without python3, leaves a lane with no way to tell "no zombies because it works" from "no
// zombies because nothing ran".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const HARNESS = path.join(__dirname, 'round538-harness.cjs');
const root = path.resolve(__dirname, '..');
const tmp = '/tmp/vp-subreaper-' + process.pid;
fs.mkdirSync(tmp, { recursive: true });

function fixture(name, body) {
  const file = path.join(tmp, name);
  fs.writeFileSync(file, "require(" + JSON.stringify(HARNESS) + ");\n" + body);
  return file;
}
function run(file, env) {
  return spawnSync(process.execPath, [file], {
    cwd: root, encoding: 'utf8', timeout: 60000,
    env: Object.assign({}, process.env, { VP_TEST_ROOT: root }, env || {}),
  });
}

const exited = fixture('exits-nonzero.cjs', "console.log('FIXTURE-RAN');\nthrow new Error('deliberate failure');\n");
const killed = fixture('killed.cjs', "console.log('FIXTURE-RAN');\nprocess.kill(process.pid, 'SIGKILL');\n");
const bytes = fixture('prints.cjs', "process.stdout.write('OUT-A\\nOUT-B\\n');\nprocess.stderr.write('ERR-A\\n');\nprocess.exit(0);\n");
const envs = fixture('says-how-it-ran.cjs',
  "const fs=require('node:fs');const comm=fs.readFileSync('/proc/'+process.ppid+'/comm','utf8').trim();"
  + "console.log(JSON.stringify({subreaper:process.env.VP_SUBREAPER||'',parent:comm}));\n");

const rows = [];
try {
  // 1. The exit code, on a guard that fails: the same non-zero number through the wrapper and without it.
  const wrapped = run(exited, {});
  const plain = run(exited, { VP_SUBREAPER: '0' });
  assert.notEqual(wrapped.status, 0, 'a failing guard exits non-zero through the wrapper: ' + wrapped.status);
  assert.equal(wrapped.status, plain.status, 'and it is the same number with the wrapper off: ' + wrapped.status + ' vs ' + plain.status);
  assert.ok(wrapped.stdout.includes('FIXTURE-RAN'), 'the guard ran, so the code came from it');
  rows.push('a failing guard: exit ' + wrapped.status + ' wrapped, ' + plain.status + ' direct');

  // 2. A killed run still reads as a kill, not as a clean exit.
  const killedWrapped = run(killed, {});
  const killedPlain = run(killed, { VP_SUBREAPER: '0' });
  assert.equal(killedWrapped.signal, 'SIGKILL', 'a killed guard is reported as SIGKILL through the wrapper: ' + killedWrapped.signal);
  assert.equal(killedWrapped.signal, killedPlain.signal, 'the same signal the direct run reports');
  rows.push('a guard killed by SIGKILL: signal ' + killedWrapped.signal + ' wrapped and direct');

  // 3. The bytes. Nothing of the wrapper's own is on either stream, and both lines arrive in order.
  const bytesWrapped = run(bytes, {});
  assert.equal(bytesWrapped.stdout, 'OUT-A\nOUT-B\n', 'stdout is byte for byte: ' + JSON.stringify(bytesWrapped.stdout));
  assert.equal(bytesWrapped.stderr, 'ERR-A\n', 'stderr is byte for byte: ' + JSON.stringify(bytesWrapped.stderr));
  assert.equal(bytesWrapped.status, 0, 'and the clean exit is still 0');
  rows.push('stdout and stderr: identical bytes, exit 0');

  // 4. It engaged with no flag: the guard runs under the wrapper and its parent is the wrapper, not node.
  const engaged = run(envs, {});
  const said = JSON.parse(engaged.stdout.trim().split('\n').pop());
  assert.equal(said.subreaper, '1', 'the guard ran with the re-exec in place: ' + JSON.stringify(said));
  assert.ok(/python/.test(said.parent), 'its parent is the wrapper: ' + JSON.stringify(said));
  rows.push('no flag needed: the guard ran under ' + said.parent + ' with VP_SUBREAPER=' + said.subreaper);

  // 5. The escape hatch: one line saying it is off, and the guard still runs.
  const off = run(envs, { VP_SUBREAPER: '0' });
  assert.ok(/VP_SUBREAPER=0 - running directly/.test(off.stdout), 'turning it off says so: ' + JSON.stringify(off.stdout));
  const offSaid = JSON.parse(off.stdout.trim().split('\n').pop());
  assert.equal(offSaid.parent, 'node', 'and the guard really ran direct: ' + JSON.stringify(offSaid));
  rows.push('VP_SUBREAPER=0: one line saying it is off, and the guard runs direct');

  // 6. No python3: it runs the guard anyway and says why, rather than going quiet.
  const noPython = run(bytes, { PATH: tmp });
  assert.equal(noPython.status, 0, 'the guard still ran: ' + noPython.status + ' ' + noPython.stderr);
  assert.ok(/python3 did not run/.test(noPython.stdout), 'the fallback says why: ' + JSON.stringify(noPython.stdout));
  assert.ok(noPython.stdout.endsWith('OUT-A\nOUT-B\n'), 'and the guard\'s own bytes still arrive: ' + JSON.stringify(noPython.stdout));
  rows.push('no python3: the guard runs anyway and the line says the wrapper was unavailable');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log('PASS the subreaper wrapper passes through the exit code, a kill, and every byte, and says when it is off');
for (const row of rows) console.log('  ' + row);
