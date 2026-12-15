#!/usr/bin/env node
// Round 9771 (worker 2): a card that owns a status line must not answer its own refusals somewhere that vanishes.
//
// The rule was written down (rounds 8203, 9759, 9761, 9762, 9764, 9765, 9766) and still did not propagate: four cards
// built after it answered in toasts, and each one had to be found by hand. A rule that has to be remembered is a rule
// that will be forgotten, so this is the check instead of the memory.
//
// What it reads, and why it is bounded this way:
//   - a card is a `mkCard('id', ...)` call. Its status lines are the ids inside the markup argument literal that end in
//     Msg, Note, Status, Hint or Notice - the five ways the cards in this file name that line - plus every id whose tag
//     carries role="status" or aria-live. Round 9777 (w2): the name test alone missed lines that behave as status lines
//     and are named for their job instead - listeningCard261's #lsLine261, reviewDesk261's #rvDue261, spreadCard's
//     #spInfo. Renaming markup to satisfy a regex is the tail wagging the dog, so the attribute decides. It found three
//     cards answering in toasts that the name test could not see, and all three answer in their line now.
//   - the code that answers lives after the literal, so the check takes the enclosing function of the mkCard call and
//     brace-matches it. That is exact for a balanced file, and it is why this does not use "the next mkCard" or "the next
//     module close": those over-reach when one module holds several cards, and a gate that blocks a lane wrongly costs
//     more than a card it never sees.
//   - a card whose enclosing function cannot be found is SKIPPED and counted, never guessed at.
//   - `toastUndo` is exempt: it carries an Undo chip, and an undo has to live where a person can reach it for a few
//     seconds, which a status line cannot offer (round 9765).
//   - every card that calls the toast function must own a line the check can see (round 9782, Main's rule). It is keyed on
//     the toast, not on the card: a card that only ever succeeds owes nothing, and a card with neither a line nor a toast is
//     silent, which cannot be wrong. `activityCard` is that second case and stays as it is.
//   - a card can be exempted, and the exemption has to say why: a comment inside the card's own function reading
//     "// check-card-toasts: exempt - <reason>". The reason is printed beside the card so the next reader can judge it,
//     and a card that carries the marker is counted as exempt rather than as clean, so the count cannot be read as
//     "every card in this file answers in its line".
//
// usage: node scripts/check-card-toasts.cjs [--json]
// exit: 0 clean, 1 offenders found, 2 the file could not be read.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(root, 'index.html');
let src;
try { src = fs.readFileSync(file, 'utf8'); } catch (e) { console.error('check-card-toasts: cannot read index.html: ' + e.message); process.exit(2); }

// Ids in this file end with a round number, so the suffix test allows the digits: smMsg262, edMsg262, paMsg262.
const STATUS = /(Msg|Note|Status|Hint|Notice)[0-9]*$/;

// A card that cannot answer in its line says so in a comment inside its function, with the reason after a dash.
const EXEMPT = /\/\/\s*check-card-toasts:\s*exempt\s*-\s*([^\n]*)/;

// Scan one JS string literal starting at the quote at `i`. Returns { text, end } or null when unterminated.
function readLiteral(s, i) {
  const q = s[i];
  if (q !== '"' && q !== "'" && q !== '`') return null;
  let out = '';
  for (let j = i + 1; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { out += s[j + 1] || ''; j++; continue; }
    if (c === q) return { text: out, end: j };
    out += c;
  }
  return null;
}

// Read the argument list of the call whose '(' is at `open`. Returns the literals in order, with their offsets.
function readArgs(s, open) {
  const args = [];
  let depth = 0, i = open;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '(') { depth++; continue; }
    if (c === ')') { depth--; if (depth === 0) break; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const lit = readLiteral(s, i);
      if (!lit) return args;
      args.push(lit);
      i = lit.end;
    }
  }
  return args;
}

// The enclosing function of a call at offset `at`: find the nearest `(function` above it, then brace-match.
function enclosingFunction(s, at) {
  let i = s.lastIndexOf('(function', at);
  const alt = s.lastIndexOf('function(', at);
  const alt2 = s.lastIndexOf('function (', at);
  i = Math.max(i, alt, alt2);
  if (i < 0) return null;
  const open = s.indexOf('{', i);
  if (open < 0 || open > at) return null;
  let depth = 0;
  for (let j = open; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return { start: open, end: j }; }
  }
  return null;
}

const lineOf = (s, at) => s.slice(0, at).split('\n').length;

const cards = [];
let skipped = [];
let offenders = [];
let exempt = [];

const re = /mkCard\(\s*/g;
let m;
while ((m = re.exec(src))) {
  const open = src.indexOf('(', m.index);
  const args = readArgs(src, open);
  if (args.length < 3) { skipped.push({ line: lineOf(src, m.index), why: 'fewer than three arguments' }); continue; }
  const id = args[0].text.trim();
  const markup = args[2].text;
  const byName = (markup.match(/id="([A-Za-z0-9_\-]+)"/g) || [])
    .map((x) => x.slice(4, -1))
    .filter((x) => STATUS.test(x));
  const byRole = (markup.match(/<[a-zA-Z][^<>]*>/g) || [])
    .filter((tag) => /role="status"|aria-live=/.test(tag))
    .map((tag) => (tag.match(/id="([A-Za-z0-9_\-]+)"/) || [])[1])
    .filter(Boolean);
  const statusIds = [...new Set(byName.concat(byRole))];
  const scope = enclosingFunction(src, m.index);
  if (!scope) { skipped.push({ id, line: lineOf(src, m.index), why: 'enclosing function not found' }); continue; }
  const body = src.slice(scope.start, scope.end);
  const bodyStart = scope.start;
  const marker = body.match(EXEMPT);
  if (marker) {
    // The reason may be wrapped over the comment lines that follow, so it is joined back into one sentence.
    const rest = body.slice(marker.index).split('\n');
    const why = [marker[1]].concat(rest.slice(1).map((l) => l.trim()).filter((l) => l.indexOf('//') === 0).map((l) => l.replace(/^\/\/\s*/, ''))).join(' ').replace(/\s+/g, ' ').trim();
    exempt.push({ card: id, line: lineOf(src, m.index), why });
    cards.push({ id, line: lineOf(src, m.index), statusIds, toasts: 0, exempt: true });
    continue;
  }
  let count = 0, firstSentence = '';
  // Longest first: "toast" matches inside "toastUndo", and that exemption has to hold.
  const call = /\b(?:window\.)?(toastUndo|toastFail9064|toast)\s*\(\s*(?:T\(\s*)?(['"])([\s\S]{0,120}?)\2/g;
  let c;
  while ((c = call.exec(body))) {
    const kind = c[1];
    const at = bodyStart + c.index;
    const sentence = c[3].replace(/\s+/g, ' ').trim();
    if (!firstSentence) firstSentence = sentence;
    if (kind === 'toastUndo') continue; // carries an Undo chip - see the header
    count++;
    // A card with no line is reported once, by the card, rather than once per toast: the finding is the card, and eleven
    // lines saying the same thing about eleven toasts is a wall, not a report.
    if (!statusIds.length) continue;
    offenders.push({ card: id, line: lineOf(src, at), kind, sentence });
  }
  // Round 9782 (w2): the rule Main set, keyed on the toast rather than on the card. A card that can speak through a toast
  // must own a line the check can see; a card that only ever succeeds owes nothing, and a card with neither a line nor a
  // toast is silent, which cannot be wrong. It is an equality over the toast set: any toast, any missing line, is a
  // failure. dustCard was the one card it flagged, and it has a line now.
  if (!statusIds.length && count) {
    offenders.push({ card: id, line: lineOf(src, m.index), kind: 'no-line', sentence: firstSentence });
  }
  cards.push({ id, line: lineOf(src, m.index), statusIds, toasts: count, noStatus: !statusIds.length });
}

const withStatus = cards.filter((c) => !c.noStatus);
const json = process.argv.includes('--json');
if (json) {
  console.log(JSON.stringify({ checked: withStatus.length, skipped: skipped.length, offenders, exempt }, null, 1));
} else {
  for (const o of offenders) {
    if (o.kind === 'no-line') {
      console.log('index.html:' + o.line + ': ' + o.card + ' answers in a toast but owns no line the check can see: "' + o.sentence + '"');
    } else {
      console.log('index.html:' + o.line + ': ' + o.card + ' owns a status line but answers in ' + o.kind + ': "' + o.sentence + '"');
    }
  }
  console.log('check-card-toasts: ' + withStatus.length + ' cards checked, ' + skipped.length + ' skipped, ' + offenders.length + ' offenders' + (exempt.length ? ', ' + exempt.length + ' exempt' : ''));
  for (const e of exempt) console.log('  exempt: ' + e.card + ' at line ' + e.line + ' - ' + e.why);
  for (const s of skipped) console.log('  skipped: ' + (s.id || '(unnamed)') + ' at line ' + s.line + ' - ' + s.why);
}
process.exit(offenders.length ? 1 : 0);
