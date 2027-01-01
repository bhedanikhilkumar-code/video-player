// Round 11796 (worker 4), from main: the build check that catches "a bundle edited with nothing telling a returning device" is
// scripts/check-bundles.sh. It read the announcement off the file's name - the name carries the first ten hex of the bundle's own
// sha1 - and a stable name makes that impossible. The failure it was built for does not go away when the name stops changing; it
// gets quieter, which is worse. So the same one command answers "is this tree consistent" for both worlds: a hashed name must still
// carry its content, and a stable name's bytes are tied to the base and to sw.js's cache version by scripts/check-bundle-cache-bust.py.
//
// Round w13 changed that second half on purpose. 11796 put it in scripts/bundles.manifest, which can only record a stable bundle's bytes
// by being rewritten on every bundle round - the churn the stable name exists to end - so the announcement lives in the cache version
// now, where a device actually reads it. This guard was rewritten to the new decision rather than deleted, because the failure it was
// written for is still the failure it must catch.
//
// What this drives: the real scripts/check-bundles.sh, run against small trees this guard builds, one tree per case. Both remedies
// are different - relink while the name is still hashed, update the manifest once it is stable - so each case asserts the sentence
// a lane would be sent by, not only the exit code.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const check = path.join(root, 'scripts', 'check-bundles.sh');
const sha1 = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);

let made = 0;
function tree({ name, body, pageNames, manifest }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcheck-'));
  made += 1;
  fs.writeFileSync(path.join(dir, name), body);
  fs.writeFileSync(path.join(dir, 'index.html'),
    '<!doctype html><script src="' + (pageNames || name) + '"></script>');
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), (manifest || []).join('\n') + (manifest && manifest.length ? '\n' : ''));
  return dir;
}

function run(dir) {
  try {
    const out = execFileSync('sh', [check, dir], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { code: 0, out: String(out) };
  } catch (e) {
    return { code: e.status === undefined ? -1 : e.status, out: String(e.stdout || '') + String(e.stderr || '') };
  }
}

const bodyA = 'var a = 1;\n';
const hashedA = 'app-1.' + sha1(bodyA) + '.js';

// One: the world the check was written for. A hashed name carrying its own content, recorded in the manifest, named by the page.
{
  const r = run(tree({ name: hashedA, body: bodyA, manifest: [hashedA + ' ' + sha1(bodyA)] }));
  assert.equal(r.code, 0, 'a consistent hashed tree passes: ' + r.out.trim());
}

// Two: the bundle was edited and nothing announced it, while the name still carries a hash. The remedy is a relink.
{
  const edited = bodyA + 'var b = 2;\n';
  const r = run(tree({ name: hashedA, body: edited, manifest: [hashedA + ' ' + sha1(bodyA)] }));
  assert.equal(r.code, 1, 'an edited bundle under a hashed name fails');
  assert.match(r.out, /vp-relink\.cjs/, 'and says to relink: ' + r.out.trim());
}

// Three: the world the name is going to. A stable name, recorded in the manifest, named by the page - a consistent tree, and it
// must pass.
{
  const r = run(tree({ name: 'app-1.js', body: bodyA, manifest: ['app-1.js ' + sha1(bodyA)] }));
  assert.equal(r.code, 0, 'a consistent stable-name tree passes: ' + r.out.trim());
  assert.ok(!/ten-hex/.test(r.out), 'and is not refused for carrying no hash in its name');
}

// Four: the same failure as case two, in the world with a stable name - and the answer changed in round w13. A tree with no base to
// compare against is not refused on the manifest's account any more, because the manifest is no longer where a stable bundle's bytes
// are recorded; the refusal for an edited stable bundle comes from scripts/check-bundle-cache-bust.py, against the base and against
// sw.js's cache version. That check has its own guard (tests/guard-bundle-cache-bust.cjs), and this case asserts the half that lives
// here: the manifest neither ties the bundle nor is named as the remedy.
{
  const edited = bodyA + 'var b = 2;\n';
  const r = run(tree({ name: 'app-1.js', body: edited, manifest: ['app-1.js ' + sha1(bodyA)] }));
  assert.equal(r.code, 0, 'an edited stable bundle is not refused on the manifest account: ' + r.out.trim());
  assert.ok(!/is not recorded in/.test(r.out) && !/--write/.test(r.out),
    'and the manifest is not named as what announced it: ' + r.out.trim());
}

// Five: a bundle the page never loads is still caught, whichever naming the tree uses.
{
  const r = run(tree({ name: hashedA, body: bodyA, pageNames: 'app-1.0000000000.js', manifest: [hashedA + ' ' + sha1(bodyA)] }));
  assert.equal(r.code, 1, 'a bundle the page does not name still fails');
  assert.match(r.out, /index\.html does not name it/, 'with the message it already had: ' + r.out.trim());
}

console.log('PASS the build check passes a consistent tree in both namings and names the right remedy for an edited bundle');
