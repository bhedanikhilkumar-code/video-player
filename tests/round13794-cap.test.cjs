// Round 13794 (w4): a stack may carry four rounds, and five is refused by the number the code enforces.
//
// From main: at twelve landings an hour and four rounds per landing, each round with its own commit and merge, the day clears two
// thousand commits - and four is where the sample can still carry a round honestly, at eight executed guards each. The cap was 3 in
// the code while its own docstring said two. This drives load_stack() itself with four round files and with five.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-'));
const roundFile = (i) => {
  const msg = path.join(work, 'm' + i + '.txt');
  const title = path.join(work, 't' + i + '.txt');
  const body = path.join(work, 'b' + i + '.txt');
  fs.writeFileSync(msg, 'Round 99' + i + ': a stacked round\n\nBody.\n');
  fs.writeFileSync(title, 'Round 99' + i + ': a stacked round\n');
  fs.writeFileSync(body, 'Body.\n');
  const spec = path.join(work, 'r' + i + '.json');
  fs.writeFileSync(spec, JSON.stringify({ message_file: msg, title_file: title, body_file: body,
    files: ['docs/lane-notes-' + i + '.md'], patch: 'scripts/patch-' + i + '.py' }));
  return spec;
};
const specs = [0, 1, 2, 3, 4].map(roundFile);

const probe = `
import contextlib, importlib.util, io, json, os, sys, types
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
os.chdir(${JSON.stringify(root)})
SPECS = ${JSON.stringify(specs)}
r = {'has': hasattr(m, 'load_stack') and hasattr(m, 'STACK_MAX')}
if not r['has']:
    print('PROBE' + json.dumps(r))
    raise SystemExit(0)
r['cap'] = m.STACK_MAX

def run(n):
    args = types.SimpleNamespace(stack=True, round=SPECS[:n], files=[], delete=[], test=[], patch=[], rounds=None)
    buf = io.StringIO()
    code = 0
    with contextlib.redirect_stdout(buf):
        try:
            m.load_stack(args)
        except SystemExit as e:
            code = e.code if isinstance(e.code, int) else 1
    return {'code': code, 'said': buf.getvalue()[-700:], 'rounds': len(getattr(args, 'rounds', None) or [])}

r['four'] = run(4)
r['five'] = run(5)
print('PROBE' + json.dumps(r))
`;
const p = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
const line = (p.stdout || '').split('\n').filter((l) => l.startsWith('PROBE')).pop();
assert.ok(line, 'the probe printed no result: ' + ((p.stdout || '') + (p.stderr || '')).slice(0, 900));
const r = JSON.parse(line.slice(5));
assert.equal(r.has, true, 'the landing has no stack cap to drive');
assert.equal(r.cap, 4, 'the cap is not four: ' + r.cap);

assert.equal(r.four.code, 0, 'a four-round stack was refused: ' + r.four.said);
assert.equal(r.four.rounds, 4, 'a four-round stack did not load four rounds: ' + JSON.stringify(r.four.rounds));

assert.equal(r.five.code, 2, 'a five-round stack was accepted: ' + r.five.said);
assert.match(r.five.said, /capped at 4 rounds and this one names 5/, 'the refusal does not name the cap and the count: ' + r.five.said);
assert.match(r.five.said, /eight/, 'the refusal does not say why four is the cap: ' + r.five.said);

console.log('PASS four rounds load as a stack and five are refused by the number the code enforces');
