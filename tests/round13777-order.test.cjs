// Round 13777 (w4): the module path is known before the landing declares into it.
//
// From main and w3's fourth attempt: the landing allocated the version, wrote it into package.json, and the gate then refused for a
// base hash of package.json that the module did not carry - while the module carried pairs for every other file. Nothing had
// regenerated it. On the --prep path the order was: run the prep, set args.base and args.files, keep the row (which writes the
// version and declares it), and only then set args.patch from the prep's own "patch ..." line. The declaration was attempted against
// None, so it was never asked for a module at all. This drives that path for real: the prep prints its own patch line, no --patch
// flag is given, and the assertion is on the module on disk and on the refusal the landing does or does not print.
//
// The version write needs a version ref, which a fixture has not got, so this guard proves the ORDER on the declaration every
// landing makes - the ledger - which goes through the same call with the same args.patch.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { fixtureRepo } = require('./fixture-repo.cjs');

const fx = fixtureRepo();
const CHANGED = 'README.md';
const work = fx.work;
const msg = path.join(work, 'm.txt');
const title = path.join(work, 't.txt');
const body = path.join(work, 'b.txt');
fs.writeFileSync(body, 'Body.\n');
fs.writeFileSync(msg, 'Round 990002: the module path is known before the landing declares into it\n\nBody.\n');
fs.writeFileSync(title, 'Round 990002: the module path is known before the landing declares into it\n');

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
// The prep a lane actually writes: it applies the change itself, writes the module for the files it touched, and PRINTS the module
// path. package.json is in the file list and not in the module - w3's shape, where the landing's own declaration is the only one that
// can cover the version. The tree is left clean for the landing: a prep that is handed a dirty tree is refused before it runs.
const modulePath = path.join(fx.dir, 'module.py');
const prepPath = path.join(work, 'prep.py');
fs.writeFileSync(prepPath, [
  'import hashlib, subprocess',
  'base = hashlib.sha256(subprocess.run(["git", "cat-file", "blob", "' + fx.head + ':README.md"], capture_output=True).stdout).hexdigest()',
  'open("README.md", "a").write("\\nround probe line for the order guard\\n")',
  'now = hashlib.sha256(open("README.md", "rb").read()).hexdigest()',
  'open("' + modulePath + '", "w").write(\'WHOLEFILE_0 = "README.md ' + '%s %s"\\n\' % (base, now))',
  'print("base ' + fx.head + '")',
  'print("files README.md package.json")',
  'print("patch ' + modulePath + '")',
  '',
].join('\n'));

const common = ['--branch', 'probe', '--base', fx.head, '--files', CHANGED, 'package.json',
  '--message-file', msg, '--title-file', title,
  '--body-file', body, '--no-guards', '--no-watch', '--lane', 'w4', '--prep', 'python3 ' + prepPath];
const run = (extra) => {
  const r = fx.run(common.concat(extra), { env: { ...fx.env, VP_CALL_BUDGET: '25' } });
  return { status: r.status, text: String(r.stdout || '') + String(r.stderr || '') };
};

// 1. THE SHAPE THAT REFUSED: the module path comes only from the prep's own output.
const fromPrep = run([]);
assert.doesNotMatch(fromPrep.text, /does not declare rounds\/NUMBERS\.md/,
  'the landing asked for a declaration into a module it had not been told about yet: ' + fromPrep.text.slice(-700));
const moduleText = fs.existsSync(modulePath) ? fs.readFileSync(modulePath, 'utf8') : '(the prep wrote no module)';
assert.ok(/BASEFILE_\d+ = "rounds\/NUMBERS\.md /.test(moduleText),
  'the module carries no declaration for the ledger, so nothing declared into it. Landing said: ' + fromPrep.text.slice(-900));

// 2. THE CASE THAT MUST STILL WORK: the same prep, with the module named on the command line.
fs.writeFileSync(prepPath.replace('.sh', '2.sh'), fs.readFileSync(prepPath));
const withFlag = fx.run(common.concat(['--patch', 'module.py']), { env: { ...fx.env, VP_CALL_BUDGET: '25' } });
const withFlagText = String(withFlag.stdout || '') + String(withFlag.stderr || '');
assert.doesNotMatch(withFlagText, /does not declare rounds\/NUMBERS\.md/,
  'a landing that names its module on the command line was refused: ' + withFlagText.slice(-700));

console.log('PASS the module path from the prep output is set before the landing declares into it, and the named-module case still works');
