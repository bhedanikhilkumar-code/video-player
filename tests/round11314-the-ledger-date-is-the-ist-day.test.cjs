// Round 11314 (worker 4), from main. The ledger's date column took the UTC date, so round 11312 landed at 01:05 IST on the 18th
// and was dated the 17th - the day before the day the count says it belongs to. The column and the count read one clock now,
// the IST one, which is also the zone the day boundary is derived in.
//
// Driven from both sides of midnight and across the UTC boundary, with the clock handed in: 01:05 IST is the 18th, 23:59 IST
// is the 18th, and 18:35Z - which is 00:05 IST on the 18th - is the 18th too, not the 17th the UTC date would print.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = (body) => {
  const file = path.join(os.tmpdir(), 'ledgerdate-' + process.pid + '-' + body.length + '.py');
  fs.writeFileSync(file, `
import sys, json, datetime, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`);
  const out = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return JSON.parse(out.trim().split('\n').filter((l) => l.trim().startsWith('{')).pop());
};

const at = (iso) => py(`
fixed = datetime.datetime.fromisoformat(${JSON.stringify(iso)})
m.now_ist = lambda: fixed
print(json.dumps({'row': m.ledger_line('99002', 'w4', 'a probe round')}))
`).row;

assert.match(at('2026-12-18T01:05:00+05:30'), /^\| 99002 \| w4 \| 2026-12-18 \|/, '01:05 IST is the 18th');
assert.match(at('2026-12-18T23:59:00+05:30'), /\| 2026-12-18 \|/, '23:59 IST is still the 18th');
assert.match(at('2026-12-17T18:35:00+00:00'), /\| 2026-12-18 \|/, '18:35Z is the 18th in India');
assert.match(at('2026-12-17T18:25:00+00:00'), /\| 2026-12-17 \|/, '18:25Z is still the 17th in India');

const day = py(`
print(json.dumps({'start': m.day_start(m.now_ist())}))
`).start;
assert.match(day, /T00:00:00\+05:30$/, 'the count boundary is a midnight in IST: ' + day);

console.log('PASS the ledger dates a round by the IST day, and the count and the column read one clock');
