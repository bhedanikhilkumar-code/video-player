// Round 8964: the message file's first line is the subject, and a lane that writes one paragraph makes its own prose
// the subject.
//
// From main, after w12's abort: w12's message file was one long paragraph, so round_number() read the whole paragraph as
// the subject and refused it for a round it was only mentioning. Main's reading - no hidden check - matched the code, so
// nothing in the landing is narrowed here. What was missing is the convention on the page: a lane that knows line one is
// the subject keeps a mention of an earlier round out of it, and a lane that does not writes a paragraph and gets an
// abort quoting a number it never took.
//
// The guard proves three things: the page says it, a one-paragraph file really does hand its whole text to round_number()
// as the subject (the behaviour the sentence describes), and a two-line file keeps the body out of the subject.
const assert = require('assert');
const { execFileSync } = require('child_process');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// Reading land.py means importing it, and an import writes scripts/__pycache__/ - an untracked directory, which refuses
// the next gate for anyone in this tree. Round 8966 found the bytecode a minute after 8964 landed; every python call in
// this file carries the switch, and the guard for it runs this file and checks the tree afterwards.
const PY = { ...process.env, PYTHONDONTWRITEBYTECODE: '1' };

const roundNumberFor = (text) => {
  const script = [
    'import importlib.util, json, sys',
    "spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')",
    'm = importlib.util.module_from_spec(spec)',
    'spec.loader.exec_module(m)',
    'print(json.dumps(m.round_number(sys.stdin.read())))',
  ].join('\n');
  return JSON.parse(execFileSync('python3', ['-c', script], { cwd: ROOT, input: text, encoding: 'utf8', env: PY }).trim());
};

// 1. the page a lane reads says it: --help and the module docstring both carry the convention
const help = execFileSync('python3', ['scripts/land.py', '--help'], { cwd: ROOT, encoding: 'utf8', env: PY });
assert.ok(/first line/i.test(help), 'land.py --help should say the message file\'s first line is the subject');
assert.ok(/one paragraph|one-paragraph/i.test(help), 'land.py --help should say a one-paragraph file makes its own prose the subject');

const docstring = execFileSync('python3', ['-c',
  "import importlib.util; spec = importlib.util.spec_from_file_location('land', 'scripts/land.py'); "
  + "m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); print(m.__doc__)"],
{ cwd: ROOT, encoding: 'utf8', env: PY });
assert.ok(/first line is the subject/i.test(docstring), 'the landing page (module docstring) should carry the convention');

// 2. the behaviour the convention describes: a one-paragraph message file hands its whole text to round_number()
const oneParagraph = 'The guard for this card pinned one thing and stopped before the end. Round 9846 pinned what a '
  + 'stalled tab does to the count, which is why this round reads it again and pins the other half.';
assert.strictEqual(roundNumberFor(oneParagraph), '9846',
  'a one-paragraph message file makes its own prose the subject, so a round it only mentions becomes the round it takes');

// 3. and the shape the convention asks for keeps the body out of the subject
const twoLines = 'Round 8964: the message file\'s first line is its subject\n\n'
  + 'The body may mention Round 9846 freely - that is what the body is for.';
assert.strictEqual(roundNumberFor(twoLines), '8964',
  'with a subject line, a mention of an earlier round in the body is not the round being taken');

console.log('round 8964: the page says line one is the subject; a one-paragraph file makes its own prose the subject; '
  + 'a subject line keeps the body out of it');
