#!/usr/bin/env node
// Round 9107 (worker 8): the parse phase of the inline-script guard, for the pre-push gate.
//
// tests/round8513-inline-scripts-parse.test.cjs is the fuller guard: it parses every block and then loads the
// page for real to prove it boots. The second half is a different claim, and it launches a browser - which is
// contention no lane planned for when it is done at landing time, and which can skew any timing a lane reads
// from that run. A gate needs the parse claim only: does every inline block parse, and if not, which block and
// which line.
//
// So this is the same rule, the same regex and the same naming as the guard's first phase, with no browser and
// no dependencies. The gate calls this by default and the fuller guard behind --with-load.
//
// Run: node scripts/prepush-parse.mjs [index.html]
// Exit 0 and one PASS line, or exit 1 and one JSON object per bad block:
//   { block, startsAtLine, atBlockLine, error }
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const file = process.argv[2] || path.join(import.meta.dirname, '..', 'index.html');
const html = fs.readFileSync(file, 'utf8');
const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
let m, blocks = 0;
const bad = [];
while ((m = re.exec(html))) {
  if (/\bsrc\s*=/.test(m[1] || '')) continue; // an external script is not an inline block
  blocks++;
  const startsAtLine = html.slice(0, m.index).split('\n').length;
  try {
    new vm.Script(m[2], { filename: 'index.html:inline' + blocks });
  } catch (e) {
    const first = String(e.message).split('\n')[0];
    const where = /index\.html:inline\d+:(\d+)/.exec(String(e.stack));
    bad.push({ block: blocks, startsAtLine: startsAtLine, atBlockLine: where ? Number(where[1]) : null, error: first });
  }
}
if (!blocks) {
  console.error('no inline script blocks found in ' + file);
  process.exit(1);
}
if (bad.length) {
  for (const b of bad) console.log(JSON.stringify(b));
  console.error('unparseable blocks: ' + bad.length + ' of ' + blocks + ' in ' + file);
  process.exit(1);
}
console.log('PASS all ' + blocks + ' inline script blocks in ' + path.basename(file) + ' parse');
