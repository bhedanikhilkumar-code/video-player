// Round 13866 (w3-storage): the queue share card's copy link reads what the clipboard answered.
//
// This chip was the one copy path in the page that could end in silence. It said "Queue link copied" only when the write
// resolved, said nothing at all when the clipboard refused, and did nothing whatsoever in a browser with no clipboard API -
// so a tap on Copy link could leave the person with no note and no link. Every other copy path earns its sentence from the
// answer (round 8419) and says the shared failure line when it has none.
//
// Mutation check: put the empty rejection handler back and this goes red; drop the failure branch and it goes red.
const assert = require('node:assert/strict');
const vm = require('node:vm');

const html = require('./page-source.cjs')();

const FAIL = "Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.";
const SAY = 'qrCopySay13866';
const LINK = 'qrCopyLink13866';

// 1. The one copy path that answered with nothing now answers every way the clipboard can.
assert.equal(html.includes('navigator.clipboard.writeText(url).then(function () { toast(T("Queue link copied")); }, function () {});'),
  false, 'no clipboard write in the queue share card ends in an empty rejection handler');
assert.ok(html.includes('window.vpCopySafe(url, ' + SAY + ')'),
  'the chip goes through the shared copy helper and hands it its answer');
assert.ok(html.includes('function ' + SAY + '(ok)'), 'the answer has one reader');
assert.ok(html.includes(SAY + '(false)'), 'a browser with no clipboard API says so instead of nothing');

// 2. On a refusal the sentence is the shared one, and the card shows the link the sentence asks a person to select.
const at = html.indexOf('function ' + SAY + '(ok)');
assert.ok(at > 0, 'the reader is where this test expects it');
const body = html.slice(at, at + 700);
assert.ok(body.includes(FAIL), 'the refusal says the shared failure line');
assert.ok(body.includes(LINK + '.textContent = url') && body.includes(LINK + '.hidden = false'),
  'and the card shows the link, so the remedy is possible in the card');
assert.ok(html.includes('card.appendChild(' + LINK + ')'), 'the link line is in the card');

// 3. Behaviour: run the reader with a clipboard that says yes and one that says no.
const start = at;
let i = html.indexOf('{', at);
let depth = 0, end = -1;
for (let k = i; k < html.length; k++) {
  if (html[k] === '{') depth++;
  else if (html[k] === '}') { depth--; if (depth === 0) { end = k + 1; break; } }
}
assert.ok(end > i, 'the reader closes where this test can find it');
const src = html.slice(start, end);

function run(ok) {
  const notes = [];
  const link = { textContent: '', hidden: true };
  const ctx = vm.createContext({
    url: 'https://example.invalid/#q=abc',
    qrCopyLink: undefined,
    toast: (m) => notes.push(m),
    T: (m) => m
  });
  ctx[LINK] = link;
  vm.runInContext(src, ctx);
  ctx[SAY](ok);
  return { notes, link };
}
const yes = run(true);
assert.deepEqual(yes.notes, ['Queue link copied'], 'a yes says the copy happened: ' + JSON.stringify(yes.notes));
assert.equal(yes.link.hidden, true, 'and does not push the link at a person who does not need it');
const no = run(false);
assert.deepEqual(no.notes, [FAIL], 'a refusal says the shared failure line: ' + JSON.stringify(no.notes));
assert.equal(no.link.hidden, false, 'and shows the link');
assert.equal(no.link.textContent, 'https://example.invalid/#q=abc', 'the link it shows is the one the card offered');

console.log('PASS the queue share card copy link earns its sentence from the clipboard answer, says the shared failure line on a refusal, and shows the link so the remedy is possible');
