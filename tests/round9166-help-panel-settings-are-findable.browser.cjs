// Round 9166: every setting inside the help panel is findable by its own name.
//
// Round 9165's guard found the settings rows in the help panel with no finder target: larger text, high
// contrast, low-end mode, calm motion, resume, moving background, simple mode, reset, the never-suggest
// clear, and the three problem-report controls. The rows that existed pointed at the section heading, so
// a reader who searched "moving background" was scrolled to a title and left to hunt for the switch.
// Each of them has a row of its own now, and the row's title is the label already on the screen, so the
// translated string is the one the app already carries.
//
// This drives the palette the way a reader uses it - type the words, click the row - and checks that the
// control the words name is showing afterwards. Red on the commit before this one, where no row names
// these settings at all.
//
// Found while writing it, not fixed here: the row expands the help section and scrolls in the same turn,
// so the scroll is measured before the expansion and the reader can land well past the control. That is
// the next round in this lane; this pin checks that the row reaches its control, not where the page lands.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const ROWS = [
  ['Larger text', '#a11yBig'],
  ['High contrast (solid colors, strong borders)', '#a11yHc'],
  ['Low-end mode (lighter effects for slow phones)', '#a11yLow'],
  ['Calm motion (keep glass, stop animations)', '#a11yCalm'],
  ['Resume when I come back', '#autoResumeChk'],
  ['Moving background (slow drifting colours)', '#bgMotionChk'],
  ['Simple mode (hide advanced cards)', '#simpleModeChk'],
  ['Reset to default', '#resetAllBtn'],
  ['Clear the never-suggest list', '#neverClr316'],
  ['Problem report preview', '#reportText'],
  ['Send by email', '#reportMail'],
  ['Copy report', '#reportCopy'],
];
function featsTarget(label) {
  const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = src.match(new RegExp('\\["' + esc + '"[^\\]]*?"(#[A-Za-z0-9_-]+)"\\]'));
  return m && m[1];
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  for (const [label, sel] of ROWS) {
    assert.equal(featsTarget(label), sel, 'the finder has a row for "' + label + '" that lands on ' + sel);
  }
  // A row whose title has no translation row reads English on a Hindi phone, and a pin that only checks
  // the English string cannot tell a wired row from a missing one.
  const untranslated = ROWS.map((r) => r[0]).filter((label) => {
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const hindi = '[^"]*[\\u0900-\\u097F]';
    return !(new RegExp('"' + esc + '"\\s*,\\s*"' + hindi).test(src) || new RegExp('"' + esc + '"\\s*:\\s*\\["' + hindi).test(src));
  });
  assert.deepEqual(untranslated, [], 'every new row title already has its Hindi row: ' + JSON.stringify(untranslated));

  for (const [query, control] of [['moving background', 'bgMotionChk'], ['send by email', 'reportMail'], ['larger text', 'a11yBig']]) {
    await p.keyboard.down('Control');
    await p.keyboard.press('KeyK');
    await p.keyboard.up('Control');
    await p.waitForSelector('#vpPalIn', { timeout: 4000 });
    await p.fill('#vpPalIn', query);
    await p.waitForTimeout(250);
    const first = await p.evaluate(() => {
      const list = document.querySelector('#vpPalList');
      const row = list && list.querySelector('button, [role="option"], li');
      return row ? (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    });
    assert.ok(first, 'the palette lists a row for "' + query + '"');
    await p.evaluate(() => {
      const list = document.querySelector('#vpPalList');
      const row = list && list.querySelector('button, [role="option"], li');
      if (row) row.click();
    });
    await p.waitForTimeout(1500);
    const landed = await p.evaluate((id) => {
      const el = document.getElementById(id);
      if (!el) return { found: false };
      const r = el.getBoundingClientRect();
      return { found: true, shown: r.height > 0, open: !!document.querySelector('#vpPal[open]') };
    }, control);
    assert.ok(landed.found, control + ' is still on the page');
    assert.ok(landed.shown, 'choosing "' + query + '" leaves ' + control + ' showing (first row: ' + first + ')');
    assert.ok(!landed.open, 'the palette closes once a row is chosen');
  }

  assert.deepEqual(errors, []);
  console.log('PASS every setting in the help panel is a finder row of its own and lands on its control');
}).catch((e) => { console.error(e); process.exitCode = 1; });
