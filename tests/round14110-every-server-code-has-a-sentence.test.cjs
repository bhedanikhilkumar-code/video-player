// Round 14110 (downloader): every code the server can send has a sentence on the card.
//
// Measured on 4c934956: server/app.py can send 26 error codes and the card's ERR table carried 24 sentences. Seven codes had none -
// bad_body, bad_subs, bad_merge, bad_vformat, vformat_unavailable, convert_failed, unreadable - so all seven landed on "Something
// went wrong. Please try again.", which is wrong advice for a conversion that failed and says nothing at all about a container this
// server cannot make.
//
// This reads the codes out of the server and the table out of the page the app serves, so a code added tomorrow cannot land nameless
// and a sentence removed tomorrow cannot pass. It also asks each sentence for its Hindi and Gujarati row, because a card that answers
// in English only is the same gap one language over.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const server = fs.readFileSync(path.join(root, 'server', 'app.py'), 'utf8');
const src = require('./page-source.cjs')(root);

// Every way this server names a code: Bad("code", ...), code = "code", and the error dicts it builds by hand.
const codes = new Set();
for (const m of server.matchAll(/Bad\(\s*['"]([a-z_]+)['"]/g)) codes.add(m[1]);
for (const m of server.matchAll(/\bcode\s*=\s*['"]([a-z_]+)['"]/g)) codes.add(m[1]);
for (const m of server.matchAll(/['"]code['"]\s*:\s*['"]([a-z_]+)['"]/g)) codes.add(m[1]);
assert.ok(codes.size >= 20, 'the server codes were read (' + codes.size + ')');

// The card's table, read from the page the app actually serves.
const start = src.indexOf('var ERR = {');
assert.ok(start > 0, 'the card carries an ERR table');
const table = src.slice(start, src.indexOf('\n  };', start));
const sentences = new Map();
for (const m of table.matchAll(/^\s*([a-z_]+):\s*"((?:[^"\\]|\\.)*)"/gm)) sentences.set(m[1], m[2]);
assert.ok(sentences.size >= 20, 'the card sentences were read (' + sentences.size + ')');

const nameless = [...codes].filter((c) => !sentences.has(c)).sort();
assert.deepEqual(nameless, [], 'every code the server can send has a sentence: ' + nameless.join(', '));

const untranslated = [];
for (const [code, sentence] of sentences) {
  const key = sentence.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const row = src.match(new RegExp('TR_MSG\\["' + key + '"\\]\\s*=\\s*\\[([^\\]]*)\\]'))
    || src.match(new RegExp('"' + key + '"\\s*:\\s*\\[([^\\]]*)\\]'));
  if (!row) { untranslated.push(code); continue; }
  if (!/[\u0900-\u097F]/.test(row[1]) || !/[\u0A80-\u0AFF]/.test(row[1])) untranslated.push(code);
}
assert.deepEqual(untranslated, [], 'every sentence has its Hindi and Gujarati row: ' + untranslated.join(', '));

console.log('ok - all ' + codes.size + ' server codes have a sentence on the card, each in three languages');
