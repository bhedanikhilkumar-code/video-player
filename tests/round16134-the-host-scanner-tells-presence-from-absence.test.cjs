// GUARD-BUDGET: 60 s
// Round 16134 (w4): the host scanner tells a presence claim from an absence claim. A presence claim ("the app says X")
// belongs to a host; an absence claim ("X is nowhere on the page") cannot be asked of a host at all. The scanner used to
// print a host for both, which is how four correct guards looked like defects.
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hostscan-'));
const presence = [
  "const said = await p.evaluate(() => (document.body.innerText || ''));",
  "const notice = /Could not read your saved/.test(said);",
  "assert.ok(notice, 'the app says it');",
].join('\n');
const absence = [
  "const portalInDom = await p.evaluate(() => /Sign in to continue/.test(document.body.innerText || ''));",
  "assert.equal(portalInDom, false, 'the portal is not in the app document');",
].join('\n');
fs.writeFileSync(path.join(dir, 'a-presence.browser.cjs'), presence);
fs.writeFileSync(path.join(dir, 'b-absence.browser.cjs'), absence);
const out = execFileSync('python3', [path.join(root, 'scripts/message-host-scan.py'), dir], { encoding: 'utf8' });

function claimOf(name) {
  const line = out.split('\n').find((l) => l.startsWith(name));
  if (!line) return null;
  const m = /\[([a-z]+) claim\]/.exec(line);
  return m ? m[1] : null;
}
assert.equal(claimOf('a-presence.browser.cjs'), 'presence', 'a presence claim is read as one: ' + out.slice(0, 400));
assert.equal(claimOf('b-absence.browser.cjs'), 'absence', 'an absence claim is read as one: ' + out.slice(0, 400));
assert.equal(out.includes('guards that read the whole page: 2'), true, 'both files are scanned: ' + out.slice(0, 200));
fs.rmSync(dir, { recursive: true, force: true });
console.log('PASS the host scanner tells a presence claim from an absence claim');
