#!/usr/bin/env node
// The script lives in app-<n>.<sha1-10>.js beside the page now, so a lane that changes one line of script edits that
// file and then runs this: it renames the file to the hash of its new content, points index.html at the new name, and
// prints the exact WHOLEFILE_ lines a patch module needs for the gate to authorise the rename and the deletion.
//
//   node scripts/vp-relink.cjs app-1.87a3fb3ab6.js
//
// What it does not do: touch the content. The edit is the lane's; this only keeps the name honest and the page
// pointing at it. Run it after every edit to an app-*.js file, and commit the renamed file, the deletion of the old
// one, and the one-line change to index.html together.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const { execFileSync } = require('node:child_process');

const oldName = process.argv[2];
// Round w13, from main: the bundle's name is going stable, and a prep written against the hashed name has to be able to fix itself in
// one line instead of reading "no such file" and stopping. Both namings are accepted, and a name the tree does not carry is answered
// with the bundles it does carry - the current name of that family first.
if (!oldName || !/^app-\d+(\.([0-9a-f]{10}))?\.js$/.test(oldName)) {
  console.error('usage: node scripts/vp-relink.cjs app-<n>.js   (or the older app-<n>.<10 hex>.js)');
  process.exit(2);
}
const oldPath = path.join(root, oldName);
if (!fs.existsSync(oldPath)) {
  const family = oldName.split('.')[0];
  const here = fs.readdirSync(root).filter((f) => new RegExp('^' + family + '(\\.[0-9a-f]{10})?\\.js$').test(f));
  console.error('no such file: ' + oldName);
  if (here.length) {
    console.error('this tree carries ' + family + ' as: ' + here.join(', ') +
      ' - relink that name instead; the name is the file that is here, not the one the prep remembers.');
  } else {
    const any = fs.readdirSync(root).filter((f) => /^app-\d+(\.[0-9a-f]{10})?\.js$/.test(f));
    console.error('this tree carries no ' + family + ' bundle at all' + (any.length ? '; it carries: ' + any.join(', ') : '') +
      ' - check the prep, it may be building the wrong tree.');
  }
  process.exit(2);
}
// Round 12543 (w15): a tree with two bundles in it is a tree this tool must not touch. Round 12530's landing ran its prep
// twice - a call killed at the wall whose land.py kept running, and a second attempt beside it - so the first run's renamed
// bundle was left behind as an untracked file while the second run made another one, and the commit swept the orphan in.
// Refusing here turns that into one line at the prep instead of a fleet-wide check-bundles failure twenty minutes later.
// Round 12550 (w15): the check above looked at every app-* bundle in the tree, and this repo carries app-1 through app-5, all
// named by index.html - so on a clean checkout it refused every app-1 round in the fleet. A stray is a bundle the page does
// not name; that is what round 12530 left behind, and it is the only thing this tool has any business refusing. Every bundle
// index.html references is another file of the page, whatever family it belongs to.
const pageNow = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const named = new Set((pageNow.match(/app-\d+\.[0-9a-f]{10}\.js/g) || []));
const strays = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f) && f !== oldName && !named.has(f));
if (strays.length) {
  console.error('the tree carries ' + strays.length + ' bundle(s) index.html does not name: ' + strays.join(', ') +
    ' - delete them before relinking. Two preps on one worktree is the usual cause.');
  process.exit(2);
}
const body = fs.readFileSync(oldPath, 'utf8');
const n = oldName.split('.')[0];
const newName = n + '.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';

const page = path.join(root, 'index.html');
const html = fs.readFileSync(page, 'utf8');
if (html.indexOf('"' + oldName + '"') < 0) { console.error('index.html does not point at ' + oldName + ' - nothing to relink'); process.exit(2); }
if (newName === oldName) {
  console.log('unchanged: ' + oldName + ' already carries the hash of its content');
} else {
  fs.writeFileSync(path.join(root, newName), body);
  fs.unlinkSync(oldPath);
  fs.writeFileSync(page, html.replace('"' + oldName + '"', '"' + newName + '"'));
  console.log('renamed ' + oldName + ' -> ' + newName + ' and relinked index.html');
}
// Round N (worker 4), from main: the tree records the bytes it shipped in scripts/bundles.manifest, and a rename changes the name
// and its recorded hash together. A relink that left the manifest behind would fail the build check on the tree it had just fixed,
// so the manifest is written here and declared with the rest of the patch module.
const manifestPath = path.join(root, 'scripts', 'bundles.manifest');
let manifest = '';
try { manifest = fs.readFileSync(manifestPath, 'utf8'); } catch (e) { manifest = ''; }
const kept = manifest.split('\n').filter((l) => l.trim())
  .filter((l) => { const k = l.split(' ')[0]; return k !== oldName && k !== newName; });
kept.push(newName + ' ' + crypto.createHash('sha1').update(fs.readFileSync(path.join(root, newName))).digest('hex').slice(0, 10));
kept.sort();
fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
fs.writeFileSync(manifestPath, kept.join('\n') + '\n');
console.log('recorded ' + newName + ' in scripts/bundles.manifest');
// the patch module lines the gate needs: the page it started from and produced, the file that goes, the file that comes
function sha(p) { return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex'); }
let basePage = '';
try { basePage = execFileSync('git', ['show', 'origin/main:index.html'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }); } catch (e) { basePage = ''; }
if (basePage) {
  console.log('\nfor the patch module (the gate will not authorise a rename without these):');
  console.log('WHOLEFILE_0 = "index.html ' + crypto.createHash('sha256').update(basePage).digest('hex') + ' ' + sha(page) + '"');
  if (newName !== oldName) {
    let baseJs = '';
    try { baseJs = execFileSync('git', ['show', 'origin/main:' + oldName], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }); } catch (e) { baseJs = ''; }
    if (baseJs) console.log('WHOLEFILE_1 = "' + oldName + ' ' + crypto.createHash('sha256').update(baseJs).digest('hex') + ' absent"');
  }
  let baseMan = '';
  try { baseMan = execFileSync('git', ['show', 'origin/main:scripts/bundles.manifest'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { baseMan = ''; }
  console.log('WHOLEFILE_2 = "scripts/bundles.manifest ' + (baseMan ? crypto.createHash('sha256').update(baseMan).digest('hex') : 'absent') + ' ' + sha(manifestPath) + '"');
}
