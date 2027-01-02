// GUARD-BUDGET: 60 s
// Round 16140 (w4): the host scanner does not count a document.body read that sits inside a quoted string. A guard that
// writes another guard's source into a temp file carries the words "document.body.innerText" as data, and the scanner
// was counting its own fixture as a guard that reads the page.
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hostscan-fixture-'));
const fixture = [
  "const source = \"const said = await p.evaluate(() => (document.body.innerText || ''));\";",
  "fs.writeFileSync('/tmp/x.cjs', source);",
].join('\n');
const real = [
  "const said = await p.evaluate(() => (document.body.innerText || ''));",
  "assert.ok(/Could not read your saved/.test(said), 'the app says it');",
].join('\n');
fs.writeFileSync(path.join(dir, 'a-fixture-only.browser.cjs'), fixture);
fs.writeFileSync(path.join(dir, 'b-real.browser.cjs'), real);
const out = execFileSync('python3', [path.join(root, 'scripts/message-host-scan.py'), dir], { encoding: 'utf8' });
assert.equal(out.includes('guards that read the whole page: 1'), true, 'only the real read counts: ' + out.slice(0, 300));
assert.equal(out.includes('a-fixture-only.browser.cjs'), false, 'the fixture is not listed as a reader: ' + out.slice(0, 300));
assert.equal(out.includes('b-real.browser.cjs'), true, 'the real read is listed: ' + out.slice(0, 300));
fs.rmSync(dir, { recursive: true, force: true });
console.log('PASS a read inside a quoted fixture is not counted as a read');
