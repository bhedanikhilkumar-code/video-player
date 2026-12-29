// GUARD-BUDGET: 60 s
// Round 16119 (w4): the message-host list names every element the app writes a sentence into, and its row in the index
// carries its own line count. The list is generated (scripts/message-hosts.py), so a page that grows a new announcing
// element and a list that does not know about it are two different things, and this tells them apart.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
console.log('tree ' + root);

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const announcing = new Set();
for (const m of html.matchAll(/<[a-zA-Z0-9]+\b([^>]*)>/g)) {
  const a = m[1];
  if (!(a.includes('aria-live') || a.includes('role="status"') || a.includes('role="alert"'))) continue;
  const id = /id="([^"]+)"/.exec(a);
  if (id) announcing.add(id[1]);
}

function problems(doc, index, htmlIds) {
  const out = [];
  if (!doc) return ['the list is missing'];
  for (const id of htmlIds) if (!doc.includes('`' + id + '`')) out.push('the list does not name #' + id);
  const lines = doc.split('\n').filter((l) => l.startsWith('## ')).length;
  const row = index.split('\n').find((l) => l.includes('lane-notes/message-hosts.md'));
  if (!row) out.push('docs/lane-notes.md has no row for the list');
  else if (!row.includes('| ' + lines + ' |')) out.push('the row does not carry the list section count (' + lines + ')');
  return out;
}

// the accept case: a list and a row that are right must pass, so a green run is not a checker that refuses everything
{
  const okDoc = ['# Message hosts', '', '## Announcing elements (1)', '', '| `a11yCalmT` | polite | status |', ''].join('\n');
  const okIndex = '| [message-hosts.md](lane-notes/message-hosts.md) | 1 | x |\n';
  const accepted = problems(okDoc, okIndex, ['a11yCalmT']);
  assert.deepEqual(accepted, [], 'the checker accepts a list that is right: ' + JSON.stringify(accepted));
}

const docPath = path.join(root, 'docs/lane-notes/message-hosts.md');
const doc = fs.existsSync(docPath) ? fs.readFileSync(docPath, 'utf8') : '';
const index = fs.readFileSync(path.join(root, 'docs/lane-notes.md'), 'utf8');
const found = problems(doc, index, announcing);
assert.deepEqual(found, [], 'the message-host list is in step with the page: ' + JSON.stringify(found.slice(0, 8)));
console.log('PASS the message-host list names all ' + announcing.size + ' announcing elements, and its row carries its section count');
