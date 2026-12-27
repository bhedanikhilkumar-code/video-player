/* Round 14032 (w12): the rename prompt reads the row before it opens, and says so when the row is gone.

   The browser guard drives the real prompt across two tabs; this one holds the two things that can only be read from the page's
   own source: the sentence exists in all three columns of the translation table, and the prompt checks the row on both sides
   of the await. A sentence fixed only in English leaves the other two readers with the silence the round is about. */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
// Round 14131 (w16): the bundle's name comes from the helper's own list of the scripts the page names, so this test
// reads the page through tests/page-source.cjs like the other bundle readers, not index.html directly.
const named = require('./page-source.cjs').namedScripts(root).find((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.ok(named, 'the page names an app-1 bundle');
const app = fs.readFileSync(path.join(root, named), 'utf8');

const SENT = 'That video was removed in another tab. Your name was not saved.';
const row = app.match(new RegExp('"' + SENT.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '": \\["([^"]+)", "([^"]+)"\\]'));
assert.ok(row, 'the translation table carries a row keyed by the sentence a person reads');
assert.ok(row[1].includes('\u0926\u0942\u0938\u0930\u0947 \u091f\u0948\u092c'), 'the Hindi column says the other tab: ' + row[1]);
assert.ok(row[2].includes('\u0aac\u0ac0\u0a9c\u0abe \u0a9f\u0acd\u0aaf\u0abe\u0aac'), 'the Gujarati column says the other tab: ' + row[2]);

const i = app.indexOf('async function renameVideo480(id) {');
assert.ok(i >= 0, 'the bundle still has the rename prompt');
const body = app.slice(i, app.indexOf('\n  }\n', i) + 4);
assert.ok(body.includes('hadRow14032 = !vpRowGone14032(id)'), 'the prompt records whether the row was there when it opened');
assert.ok(body.includes('if (hadRow14032 && vpRowGone14032(id)) { toast(T("' + SENT + '"), undefined, { now: true }); return; }'),
  'and says so at once, and returns before anything is written, when the row left while it was open');
const check = body.indexOf('hadRow14032 && vpRowGone14032(id)');
const ask = body.indexOf('await vpAsk(');
const write = body.indexOf('prefs.customNames480[id]');
assert.ok(ask > 0 && check > ask && write > check, 'the check runs after the prompt resolves and before the name is written');
console.log('PASS the sentence has an English, Hindi and Gujarati column, the prompt reads the row before it opens, and the check runs after the prompt and before the write');
