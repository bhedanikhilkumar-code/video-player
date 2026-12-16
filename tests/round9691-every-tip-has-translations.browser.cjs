// Round 9691 (w2): a sighting said the tip card's tips were English-only. They are not - all 13 have rows, the card paints
// them through T(TIPS[idx][0]), and it re-registers with __relang, so a language switch repaints it. Measured in the browser:
// the card reads Hindi and Gujarati with the saved language set, English with English.
//
// What the sighting did show is that nothing would notice if a tip were added without its rows: the tips live in a plain
// array in index.html, and a new one would simply show English in a Hindi UI. That is what this guard is for. It reads the
// array as the page assembles it and requires, for every tip, a row with Hindi and Gujarati that are not copies of the
// English.
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const apps = fs.readdirSync(root).filter((f) => /^app-[0-9]+\.[0-9a-f]+\.js$/.test(f)).map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');

const start = html.indexOf('var TIPS = [');
assert.ok(start >= 0, 'the tips array is not where this round left it - re-read the tip card before trusting this guard');
const open = html.indexOf('[', start);
let depth = 0, end = -1;
for (let j = open; j < html.length; j++) {
  if (html[j] === '[') depth++;
  else if (html[j] === ']') { depth--; if (depth === 0) { end = j; break; } }
}
const block = html.slice(open, end + 1);
const tips = [...block.matchAll(/\["((?:[^"\\]|\\.)*)",\s*"#[A-Za-z0-9_-]+"\]/g)].map((m) => m[1]);
assert.ok(tips.length >= 10, 'the tips array parsed to ' + tips.length + ' entries - the shape changed');

const bad = [];
for (const tip of tips) {
  const row = apps.match(new RegExp('"' + tip.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/"/g, '\\"') + '":\\s*\\[\\s*"([^"]*)"\\s*,\\s*"([^"]*)"\\s*\\]'));
  if (!row) { bad.push([tip.slice(0, 60), 'no row']); continue; }
  const [, hi, gu] = row;
  if (!/[\u0900-\u097F]/.test(hi)) bad.push([tip.slice(0, 60), 'hi is not Hindi']);
  if (!/[\u0A80-\u0AFF]/.test(gu)) bad.push([tip.slice(0, 60), 'gu is not Gujarati']);
}
if (process.env.VP_TIPS_REPORT) console.log('TIPS_BAD ' + JSON.stringify(bad));
assert.deepEqual(bad, [], 'tips that would show English in a Hindi or Gujarati card: ' + JSON.stringify(bad));
console.log('PASS all ' + tips.length + ' tips have Hindi and Gujarati rows of their own');
