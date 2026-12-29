// Round 13032 (w2, desk): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset.
//
// The defect: land.py's commit step decided with `if 'errors' in res` - presence, not truthiness - so a 200 whose errors key
// was an explicit null aborted a landing whose commit had already been created, printing "null" as the only detail (w12's
// 13020). The same line cut a real server message at 400 characters. And declare_ledger_in_module's declaration is dropped by
// anything that regenerates the module after it runs, which the gate then reports as an unauthored row.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');

const TARGET = 'scripts/land.py';
const file = cwd + '/' + TARGET;
let s = fs.readFileSync(file, 'utf8');

const HELPERS =
'def commit_refused(res):\n' +
'    """Whether a createCommitOnBranch answer is a refusal. Truthiness, not presence.\n' +
'\n' +
'    Round 13032 (w2): the commit step tested `\'errors\' in res`, which is presence. GitHub answers a successful mutation with no\n' +
'    errors key at all, but an answer that carries an explicit null is still a success - and that test aborted a landing whose\n' +
'    commit had already been created, printing json.dumps(None) = "null" as the only detail (w12\'s 13020: a 20 MB mutation, the\n' +
'    commit made, "ABORT: the commit for the round did not happen, so nothing was merged"). The value is what decides now.\n' +
'    """\n' +
'    return bool((res or {}).get(\'errors\'))\n' +
'\n' +
'\n' +
'def commit_refusal_detail(res):\n' +
'    """What to print when a commit was refused: the server\'s own errors, whole enough to act on.\n' +
'\n' +
'    Round 13032 (w2): the detail was cut at 400 characters, which could end a real message before its cause. 2000 holds every\n' +
'    GitHub error seen in this file with room to spare, and the cut is only there so a runaway answer cannot fill a log.\n' +
'    """\n' +
'    return json.dumps((res or {}).get(\'errors\'))[:2000]\n' +
'\n' +
'\n';

const LEDGER_HELPER =
'def declares_ledger(module):\n' +
'    """Whether a patch module declares rounds/NUMBERS.md, the file every landing writes a row into.\n' +
'\n' +
'    Round 13032 (w2): declare_ledger_in_module appends that declaration after the prep settles the file list. Anything that\n' +
'    rewrites the module from scratch after that point - a prep rerun, a second mkpatch, a wrapper - silently drops it, and the\n' +
'    gate then refuses the row as a file no patch authored, which reads like a patch problem rather than a missing declaration.\n' +
'    This is the check that says which one it is.\n' +
'    """\n' +
'    for one in (module if isinstance(module, (list, tuple)) else [module]):\n' +
'        if not one or not os.path.exists(one):\n' +
'            continue\n' +
'        with open(one, encoding=\'utf-8\') as fh:\n' +
'            if re.search(r\'^(?:BASEFILE|WHOLEFILE)_\\\\d+ = "%s \' % re.escape(LEDGER), fh.read(), re.M):\n' +
'                return True\n' +
'    return False\n' +
'\n' +
'\n';

const OLD_STOP =
"            if 'errors' in res:\n" +
"                stop(4, 'the commit for %s did not happen, so nothing was merged'\n" +
"                     % (('round %d of %d of the stack' % (step_no, len(args.rounds))) if args.rounds else 'the round'),\n" +
"                     [json.dumps(res['errors'])[:400]])\n";
const NEW_STOP =
"            # Round 13032 (w2): this tested `'errors' in res`, which is presence and not truthiness. GitHub answers a\n" +
"            # successful createCommitOnBranch with no errors key at all, but a response that carries an explicit null is\n" +
"            # still a success - and this branch then aborted a landing whose commit had already been created, printing\n" +
"            # json.dumps(None) = \"null\" as the only detail (w12's 13020: 20 MB mutation, commit made, \"nothing was merged\").\n" +
"            # The test is the value now, and a real message is printed whole up to 2000 characters instead of 400.\n" +
"            if commit_refused(res):\n" +
"                stop(4, 'the commit for %s did not happen, so nothing was merged'\n" +
"                     % (('round %d of %d of the stack' % (step_no, len(args.rounds))) if args.rounds else 'the round'),\n" +
"                     [commit_refusal_detail(res)])\n";

const OLD_DECL_TAIL =
"        if declare_ledger_in_module(args.patch, args.base, root):\n" +
"            print('land: %s now declares %s, so the gate can authorise the row' % (args.patch, LEDGER))\n" +
"        return out\n";
const NEW_DECL_TAIL =
"        if declare_ledger_in_module(args.patch, args.base, root):\n" +
"            print('land: %s now declares %s, so the gate can authorise the row' % (args.patch, LEDGER))\n" +
"        # Round 13032 (w2): the declaration above is appended to the module the prep produced, so anything that regenerates\n" +
"        # that module afterwards drops it and the gate refuses the row as unauthored. Refusing here names the cause instead.\n" +
"        if args.patch and not declares_ledger(args.patch):\n" +
"            stop(2, 'the patch module %s does not declare %s after the prep ran, so the row this landing writes could not be '\n" +
"                    'gated. Something rewrote the module after land.py declared the ledger in it - a prep rerun, a second '\n" +
"                    'mkpatch, or a wrapper around either. Regenerate the module from the prep that runs inside the lock, and '\n" +
"                    'let land.py append the declaration; nothing was committed.' % (args.patch, LEDGER))\n" +
"        return out\n";

if (s.indexOf('commit_refused') >= 0 && s.indexOf('declares_ledger') >= 0) {
  console.log('prep: land.py already decides its commit answer by value and checks the ledger declaration');
} else {
  for (const [what, needle] of [['the tree_hash anchor', 'def tree_hash(root):\n'], ['the commit stop block', OLD_STOP], ['the ledger tail', OLD_DECL_TAIL]]) {
    if (s.split(needle).length - 1 !== 1) throw new Error(what + ' is not in land.py exactly once');
  }
  s = s.replace('def tree_hash(root):\n', HELPERS + LEDGER_HELPER + 'def tree_hash(root):\n');
  s = s.replace(OLD_STOP, NEW_STOP).replace(OLD_DECL_TAIL, NEW_DECL_TAIL);
  fs.writeFileSync(file, s);
  execSync('python3 -c ' + JSON.stringify('import ast,sys;ast.parse(open(sys.argv[1]).read())') + ' ' + JSON.stringify(file), { stdio: 'inherit' });
  console.log('prep: the commit answer is decided by value, its detail is whole to 2000, and the ledger declaration is checked');
}

const NOTE_HEAD = '## Round 13032 (w2, desk): a commit answer with "errors": null is a commit\n';
const NOTE = NOTE_HEAD + `
Not a page change, so no user report rides on it. Three faults in land.py, all of one family: land.py knowing something and
then trusting a copy of it that is no longer true.

1. **The presence test.** The commit step decided with \`if 'errors' in res:\`. GitHub answers a successful
   createCommitOnBranch with no errors key at all, but a response that carries an explicit null is still a success - and that
   test aborted a landing whose commit had already been created, printing \`json.dumps(None)\` = \`null\` as the only detail.
   w12 met it on 13020: a 20 MB mutation, the commit made, "ABORT: the commit for the round did not happen, so nothing was
   merged". Any lane whose commit came back with an explicit null lost a commit that had landed.
2. **The 400-character cut.** The same line printed \`json.dumps(res['errors'])[:400]\`, which can end a real server message
   before its cause. It prints up to 2000 now.
3. **The dropped ledger declaration.** \`declare_ledger_in_module\` appends \`rounds/NUMBERS.md\`'s base and result hashes to the
   module after the prep settles the file list. Anything that regenerates that module afterwards - a prep rerun, a second
   mkpatch, a wrapper around either - drops the declaration, and the gate then refuses the row as a file no patch authored,
   which reads like a patch problem. A refusal now names the cause and says what to do about it.

The repair keeps the behaviour of a real refusal exactly as it was: a truthy errors array still stops the landing before the
merge, with the server's own message printed. Only the null and empty cases change, and they change from "lost commit" to
"landed".

Guard: \`tests/round13032-a-null-errors-answer-is-not-a-refusal.test.cjs\` - a plain node test that runs land.py's own
\`commit_refused\` and \`commit_refusal_detail\` against the answers that matter: \`errors: null\` (must be False, and was a
refusal), no errors key (False), an empty array (False), a real errors array (True), and a message longer than 400 characters
(must arrive whole and within 2000). It also asserts the commit step decides with the predicate rather than a presence test of
its own. Red on the base on "land.py has no commit_refused(res) to decide a commit answer", green with the repair.

The general form: an answer is not refused because a key is present, and a module is not authored because it was once written.
`;
{
  const notePath = cwd + '/docs/lane-notes/w2.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w2.md already carries this section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended the section to docs/lane-notes/w2.md'); }
}

const files = ['scripts/land.py', 'docs/lane-notes/w2.md', 'scripts/prep-13032.cjs', 'scripts/land-13032.sh',
  'tests/round13032-a-null-errors-answer-is-not-a-refusal.test.cjs', 'scripts/patch-13032.py'];
execSync('python3 scripts/mkpatch.py scripts/patch-13032.py ' + JSON.stringify(base) + ' ' +
  files.filter(function (f) { return f !== 'scripts/patch-13032.py'; }).concat(['rounds/NUMBERS.md']).map(function (f) { return JSON.stringify(f); }).join(' '),
  { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete');
console.log('patch scripts/patch-13032.py');
