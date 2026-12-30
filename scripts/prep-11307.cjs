// Round 11307 (worker 14): the immutable cache rule named every root .js, which included sw.js - the one script with no
// content hash, and the one whose change makes a browser install a new worker. The two hashed families are named
// instead, so the worker is revalidated and the bundles keep their year. Idempotent.
const fs = require('fs');
const { execSync } = require('child_process');
const cwd = '/downloads/vp';
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const file = cwd + '/_headers';
let s = fs.readFileSync(file, 'utf8');

const OLD = '/*.js\n  Cache-Control: public, max-age=31536000, immutable\n';
const NEW = '# Round 11307 (worker 14): this rule named every root .js, which is not the same set - sw.js carries no content hash,\n' +
  '# and it is the one file whose change makes a browser install a new worker. Served with a year of immutable caching,\n' +
  '# the worker is never asked for again. The two hashed families are named instead.\n' +
  '/app-*.js\n  Cache-Control: public, max-age=31536000, immutable\n' +
  '/lang-*.js\n  Cache-Control: public, max-age=31536000, immutable\n';

if (s.indexOf('/app-*.js') >= 0) {
  console.log('prep: the cache rule already names the hashed scripts');
} else {
  if (s.split(OLD).length - 1 !== 1) throw new Error('the root .js cache rule was not found exactly once');
  fs.writeFileSync(file, s.replace(OLD, NEW));
  console.log('prep: the cache rule names the hashed scripts, not every root .js');
}

const files = ['_headers', 'docs/lane-notes/w14.md', 'scripts/patch-11307.py', 'scripts/prep-11307.cjs',
  'tests/round11307-the-worker-is-not-cached-immutable.browser.cjs'];
execSync('python3 scripts/mkpatch.py scripts/patch-11307.py ' + base + ' ' + ['_headers', 'docs/lane-notes/w14.md', 'rounds/NUMBERS.md'].join(' '), { cwd, stdio: 'inherit' });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ');
console.log('patch scripts/patch-11307.py');
