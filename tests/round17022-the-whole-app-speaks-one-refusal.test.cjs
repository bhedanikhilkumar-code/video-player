// GUARD-BUDGET: 25
// Round 17022 (w2): the whole app - page and every bundle it loads - speaks the one refusal sentence.
//
// Last batch of the sweep. The Note card (16985, 16990), the playlist family (17001) and the rest of app-1 (17010) moved;
// what was left was index.html's four library/playlist writes, one practice-loop write in app-3 and one PIN write in
// app-4. With those gone the shared hi/gu table no longer needs a row for the older wording either, so it goes too.
//
// The guard reads the page and every app bundle the page names, and holds the code form of the sentence, so a comment
// that quotes the old wording to explain the history does not count.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('./page-source.cjs');
const root = path.resolve(__dirname, '..');

// Round 17270 (w29): the page and the names it loads come from tests/page-source.cjs. raw() is the page as it sits on
// disk, which is what this guard scans for the older wording; namedScripts() is the list it used to regex out itself.
const html = pageSource.raw(root);
const named = pageSource.namedScripts(root).filter((n) => /^app-[0-9]\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(named.length >= 3, 'the page names its bundles, so this guard has something to read');

const LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.';
const SHORT_CODE = /(T\(|toastFail\w*\()\s*["']Could not save - the browser would not store it/g;

const files = [['index.html', html]].concat(named.map((n) => [n, fs.readFileSync(path.join(root, n), 'utf8')]));
let left = 0;
const where = [];
for (const [name, src] of files) {
  const hits = (src.match(new RegExp(SHORT_CODE.source, 'g')) || []).length;
  if (hits) { left += hits; where.push(name + ' (' + hits + ')'); }
}
assert.equal(left, 0, 'no code path in the app still says the older shorter wording (' + left + ' left in ' + where.join(', ') + ')');

const long = files.reduce((a, [, src]) => a + (src.match(new RegExp(LONG.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length, 0);
assert.ok(long >= 110, 'the app says its one refusal sentence on every one of those paths (' + long + ' sites)');

const row = /"Could not save - the browser would not store it[^"]*":\s*\[/.test(files.map(([, s]) => s).join('\n'));
// Round 17084 (w2): the downloader kept a truncated form of the same sentence in four places - "Could not save: browser
// storage is full or blocked." with no word about the changes or the backup - so the sweep's "one sentence" was one
// sentence and a half. The truncated form is refused here too, on the code form only.
const TRUNC17084 = /(T\(|toastFail\w*\()\s*["']Could not save: browser storage is full or blocked\.["']/g;
let trunc = 0;
const truncWhere = [];
for (const [name, src] of files) {
  const hits = (src.match(new RegExp(TRUNC17084.source, 'g')) || []).length;
  if (hits) { trunc += hits; truncWhere.push(name + ' (' + hits + ')'); }
}
assert.equal(trunc, 0, 'no code path says the truncated refusal without the rest (' + trunc + ' left in ' + truncWhere.join(', ') + ')');
assert.equal(row, false, 'the shared hi/gu table keeps no row for the wording nothing says any more');

console.log('ok round17022 - the app speaks one refusal sentence (' + long + ' sites across ' + files.length + ' file(s), 0 of the old wording)');
