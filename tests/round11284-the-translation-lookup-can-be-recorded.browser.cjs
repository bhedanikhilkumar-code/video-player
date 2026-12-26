/* Round 11284 (w2): the translation lookup can be recorded, so "nobody asks for this row" can be a fact.

   A dictionary row nobody asks for is either dead weight or a message that should reach someone and never does, and no
   grep can tell them apart - a key built at runtime looks exactly like a dead one to a static scan. Twice tonight a
   static scan of this dictionary produced confident findings that the page then contradicted.

   This is the instrument, test only: the app-1 bundle is intercepted on its way to the page and T() is wrapped so every
   lookup is counted on window.__vpTKeys. The app itself is untouched - the patch lives in this test's route handler, and
   the page that runs is the shipped one with one line added inside T.

   The test asserts the instrument works: lookups are recorded, the recorded keys are the page's own strings, and a key
   that the dictionary carries is among them. The list it produces is for a later round to read; nothing is deleted here.
*/
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(root).find((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(bundle, 'the page names an app-1 bundle');
const HOOK = 'function T(s) { try { (window.__vpTKeys = window.__vpTKeys || {})[s] = (window.__vpTKeys[s] || 0) + 1; } catch (e) {}';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.route('**/app-1.*.js', (route) => {
    const body = fs.readFileSync(path.join(root, bundle), 'utf8');
    const at = body.indexOf('function T(s) {');
    assert.ok(at > 0, 'T() is where this instrument expects it');
    const patched = body.slice(0, at) + HOOK + body.slice(at + 'function T(s) {'.length);
    route.fulfill({ status: 200, contentType: 'application/javascript', body: patched });
  });
  await boot();

  const keys = await p.evaluate(() => Object.keys(window.__vpTKeys || {}));
  assert.ok(keys.length > 20, 'the page looked up at least a score of strings while it booted: ' + keys.length);
  const dictKeys = new Set([...fs.readFileSync(path.join(root, bundle), 'utf8').matchAll(/"((?:[^"\\]|\\.){3,200})":\s*\[\s*"/g)].map((m) => { try { return JSON.parse('"' + m[1] + '"'); } catch { return m[1]; } }));
  const fromDict = keys.filter((k) => dictKeys.has(k));
  assert.ok(fromDict.length > 0, 'and some of them are rows the dictionary carries: ' + fromDict.slice(0, 3).join(' | '));

  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => Object.keys(window.__vpTKeys || {}).length);
  assert.ok(after > keys.length, 'opening a file asks for more strings: ' + keys.length + ' -> ' + after);
  console.log('PASS the lookup is recorded: ' + keys.length + ' keys at boot, ' + after + ' after a file, ' + fromDict.length + ' of them dictionary rows');
});
