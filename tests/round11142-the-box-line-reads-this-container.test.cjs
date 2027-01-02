// Round 11142 (worker 4, from main). The box line every browser guard and every sweep printed said "load 3.14" and meant
// nothing: os.loadavg() inside a container is the HOST's load average. This box reported 3.1 to 6.4 while /proc/loadavg
// showed one runnable process, none in uninterruptible wait, and 986 zombies that hold no CPU - so every timing line that
// quoted it described someone else's machine, in both directions.
//
// The container's own stall time is /sys/fs/cgroup/cpu.pressure. The box line reports that, the runnable count and the
// zombie count (pid pressure, not load) instead, and this holds both the harness and the sweep to it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');

// The sweep's line, called rather than grepped: it is a function, so ask it what it says.
const said = execFileSync('python3', ['-c', `
import json, importlib.util
spec = importlib.util.spec_from_file_location("sweep", "scripts/sweep-guards.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({"box": m.box_line(1), "pressure": m.pressure_state()}))
`], { cwd: root, encoding: 'utf8' }).trim();
const { box, pressure } = JSON.parse(said);
assert.match(box, /cpu pressure/, 'the sweep names cpu pressure: ' + box);
assert.match(box, /runnable/, 'and the runnable count: ' + box);
assert.match(box, /zombie process\(es\) \(pid pressure, not load/, 'and the zombie count, labelled as pid pressure: ' + box);
assert.doesNotMatch(box, /load \d/, 'and no longer prints a load average: ' + box);
assert.ok('cpu_pressure_avg10' in pressure && 'runnable' in pressure && 'zombies' in pressure,
  'and the record carries all three: ' + JSON.stringify(pressure));

// The harness builds its line inside a function the browser guard calls at boot, so the source is what can be read here -
// plus one real fact: the pressure file this box has is the one the harness reads.
const harness = fs.readFileSync(path.join(root, 'tests', 'round538-harness.cjs'), 'utf8');
assert.match(harness, /\/sys\/fs\/cgroup\/cpu\.pressure/, 'the harness reads the cgroup pressure file: ' + 'round538-harness.cjs');
assert.match(harness, /runnable/, 'and counts runnable processes');
assert.match(harness, /pid pressure, not load/, 'and says the zombies are not load');
assert.doesNotMatch(harness, /load '\+load\.toFixed/, 'and no longer prints a load average in the box line');
assert.ok(fs.existsSync('/sys/fs/cgroup/cpu.pressure'), 'the file both of them read exists on this box');

// The pressure reading is this container's, so it is a percentage and it is not the host's load average by another name.
if (pressure.cpu_pressure_avg10 !== null) {
  assert.ok(pressure.cpu_pressure_avg10 >= 0 && pressure.cpu_pressure_avg10 <= 100,
    'the pressure reading is a percentage: ' + pressure.cpu_pressure_avg10);
}

console.log('round11142: the box line reports this container\'s cpu pressure, runnable count and pid pressure, not the host load');
