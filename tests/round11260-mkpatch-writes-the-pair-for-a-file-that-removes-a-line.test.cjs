/* Round 11260 (w4): mkpatch writes the WHOLEFILE pair for any file whose patch removes a line.

   The gate authorises a file wholesale when the patch declares `WHOLEFILE_n = "<path> <base sha256> <result sha256>"` and
   both hashes hold; without that pair it audits the file line by line and refuses with "a removed line is not authored by
   any patch script". mkpatch used to write the pair only for a bundle or a file over 2 MB, so every small file that
   removed a line - a guard, a doc, index.html - went to the line audit, and w10 and w12 each lost a round there doing
   everything else right.

   Three files in a throwaway repository, because the tool reads its base blobs out of git:
   - trimmed.txt loses a line, so it must carry the pair, with the base hash git has and the result hash of the file on disk;
   - gone.txt is deleted, so it must carry the pair ending "absent";
   - grown.txt only gains a line, so it must NOT carry one - nothing was removed for the gate to authorise, and a tool that
     writes a pair for every file it touches would be claiming a hash check where none is needed.

   The hashes are asserted as literals, not as "some hex": a pair that names the wrong base is a pair the gate falls back
   from, which is the refusal this round exists to remove.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');

const REPO = path.resolve(__dirname, '..');
const git = (cwd, args) => cp.execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-pair-'));
try {
  git(dir, ['init', '-q']);
  git(dir, ['config', 'user.email', 'round@example.test']);
  git(dir, ['config', 'user.name', 'round']);
  fs.writeFileSync(path.join(dir, 'trimmed.txt'), 'one\ntwo\nthree\n');
  fs.writeFileSync(path.join(dir, 'gone.txt'), 'this file goes away\n');
  fs.writeFileSync(path.join(dir, 'grown.txt'), 'first\n');
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-qm', 'base']);
  const base = git(dir, ['rev-parse', 'HEAD']);
  const baseTrimmed = sha('one\ntwo\nthree\n');
  const baseGone = sha('this file goes away\n');

  fs.writeFileSync(path.join(dir, 'trimmed.txt'), 'one\nthree\n');           // removes the middle line
  fs.writeFileSync(path.join(dir, 'grown.txt'), 'first\nsecond\n');         // adds a line, removes nothing
  fs.unlinkSync(path.join(dir, 'gone.txt'));                                 // the whole file goes

  const modulePath = path.join(dir, 'module.py');
  const out = cp.execFileSync('python3', [path.join(REPO, 'scripts', 'mkpatch.py'), modulePath, base,
    'trimmed.txt', 'grown.txt', 'gone.txt'], { cwd: dir, encoding: 'utf8' });

  const module = fs.readFileSync(modulePath, 'utf8');
  const pairs = [...module.matchAll(/^WHOLEFILE_\d+ = "([^"]+)"$/gm)].map((m) => m[1].split(' '));
  const pairFor = (file) => pairs.find((p) => p[0] === file);

  const trimmed = pairFor('trimmed.txt');
  assert.ok(trimmed, 'a file whose patch removes a line carries a WHOLEFILE pair: ' + JSON.stringify(pairs));
  assert.equal(trimmed[1], baseTrimmed, 'the pair names the base hash git has for the file');
  assert.equal(trimmed[2], sha('one\nthree\n'), 'and the hash of the file the patch produces');

  const gone = pairFor('gone.txt');
  assert.ok(gone, 'a deleted file carries a WHOLEFILE pair: ' + JSON.stringify(pairs));
  assert.equal(gone[1], baseGone, 'the deleted file\'s pair names the base hash');
  assert.equal(gone[2], 'absent', 'and says the file is gone, which is the shape the gate reads for a removal');

  assert.equal(pairFor('grown.txt'), undefined,
    'a file that only gains a line carries no pair - nothing was removed for the gate to authorise: ' + JSON.stringify(pairs));

  assert.match(out, /WHOLEFILE|declaration/i, 'the tool says what it wrote: ' + out.trim());
  console.log('PASS mkpatch pairs a removal and a deletion with their hashes and leaves an addition alone (' +
    pairs.length + ' pair(s) for 3 files)');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
