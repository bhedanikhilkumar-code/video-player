// Round 13075 (queue lane, guard repair): tests/round8476 pins a sentence land.py no longer prints. The property it exists
// for still holds - a fresh landing without --base is refused and the refusal names --base - so the repair is the
// assertion, not the tool: it matches the refusal rather than the prose of one version of it.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const cwd = path.resolve(process.argv[2] || '/downloads/vp');
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const quiet = (c) => { try { execSync(c, { cwd, stdio: 'ignore' }); } catch (e) {} };

quiet('git fetch origin +refs/heads/main:refs/remotes/origin/main');
quiet('git reset --hard origin/main');
const base = run('git rev-parse HEAD');

const p = cwd + '/tests/round8476-land-reapplies-a-conflicted-round.test.cjs';
let s = fs.readFileSync(p, 'utf8');
const OLD = "assert.match(noArgs, /--base is required unless --resume names a pull request/,\n  'a fresh landing still needs its base: ' + noArgs.slice(-300));";
const NEW = "// Round 13075 (queue lane): land.py's refusal was rewritten by round 12830 - it now says \"--base is required.\",\n" +
  "// names --branch and --from-gate, and explains what --round does exempt. The property this asserts is that a fresh\n" +
  "// landing without a base is refused and the refusal names the missing flag; pinning the rest of the sentence made the\n" +
  "// guard read red on a tool that was right. It matches the refusal, not the prose.\n" +
  "assert.match(noArgs, /--base is required/,\n  'a fresh landing still needs its base: ' + noArgs.slice(-300));\n" +
  "assert.match(noArgs, /--from-gate/, 'and the refusal names where a landing does get its base from: ' + noArgs.slice(-300));";
if (s.indexOf('/--base is required/') >= 0) console.log('prep: the base assertion already matches the refusal');
else {
  const c = s.split(OLD).length - 1;
  if (c !== 1) throw new Error('the assertion was found ' + c + ' times, expected 1');
  s = s.replace(OLD, NEW);
  fs.writeFileSync(p, s);
  execSync('node --check ' + JSON.stringify(p), { stdio: 'inherit' });
  console.log('prep: round8476 matches the refusal land.py prints, not one version of its prose');
}

const files = ['scripts/prep-13075.cjs', 'scripts/land-13075.sh', 'scripts/patch-13075.py',
  'tests/round8476-land-reapplies-a-conflicted-round.test.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-13075.py ' + JSON.stringify(base) + ' ' +
  files.filter((f) => f !== 'scripts/patch-13075.py').map((f) => JSON.stringify(f)).join(' '),
  { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete none');
console.log('patch scripts/patch-13075.py');
