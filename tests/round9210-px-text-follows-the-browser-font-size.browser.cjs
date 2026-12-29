// Round 9210 (worker 8): the app's type scale is rem, so it follows the browser's default font size - measured at
// 360x640 with the default set to 16, 24 and 32, 1529 of 1531 text elements scaled. The survivors were px: the skip
// link, the search-builder output, the tech-stats panel, the spectrogram axis, the splash name and hint, the two toast
// bars, the reminder card, the full-screen message and its hint, the picture-in-picture labels, the timestamp
// textarea, the file-integrity output and the resume-list title and subtitle. A person who sets 24px has told every
// page they need bigger text, and a px size cannot hear that. All twelve are rem now.
// Part 1 guards the whole population from the source, because most of these surfaces are not on screen at load;
// part 2 drives the browser default and checks the ones a first paint shows actually move.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
// Round 9297 (worker 8): this scan claimed "no px font size is left in the page or the app scripts" while it could only
// see two of the four shapes a px font size is written in. Measured: a `#skipLink{font-size:12px}` declaration put in
// index.html left part 1 printing "no px font size left" - the scan reads every character of the file, so the line was
// reached and the matcher simply could not see it. The two shapes it knew were the `font:` shorthand and a `fontSize =`
// assignment; a plain `font-size:` declaration and a `fontSize:` object property were invisible. Each shape now has its
// own pattern, and each pattern is proved against a sample before the scan runs, so a pattern that stops matching a
// shape fails here instead of passing the whole page.
const SHAPES = [
  ['font shorthand', /\bfont\s*:\s*(?:[a-z0-9]+\s+)?[\d.]+px/, 'font: 700 12px/1.2 system-ui'],
  ['font-size declaration', /font-size\s*:\s*[\d.]+px/, '#x{font-size:12px}'],
  ['font-size attribute', /font-size\s*=\s*["']?[\d.]+px/, '<text font-size="12px">'],
  ['fontSize set from script', /fontSize\s*[=:]\s*["'][^"']*\d+px["']/, 'el.style.fontSize = "12px"'],
  ['fontSize object property', /fontSize\s*[=:]\s*["'][^"']*\d+px["']/, '{ fontSize: "12px" }'],
];
for (const [kind, re, sample] of SHAPES) assert.ok(re.test(sample), 'the scan can see a ' + kind + ' (' + sample + ')');
const files = ['index.html', ...fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f))];
assert.ok(files.length > 5, 'the page and its app scripts are all here (' + files.length + ')');
const offenders = [];
for (const f of files) {
  const text = fs.readFileSync(path.join(root, f), 'utf8');
  for (const [kind, re] of SHAPES) { const m = text.match(re); if (m) offenders.push(f + ': ' + kind + ' ' + m[0]); }
}
assert.deepEqual(offenders, [], 'no px font size is left in the page or the app scripts, found: ' + offenders.join(' | '));
console.log('part 1: ' + files.length + ' files, no px font size left, and all ' + SHAPES.length + ' shapes are visible to the scan');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await p.setViewportSize({ width: 360, height: 640 });
  const SEL = ['#skipLink', '#techStats506', '#spectrogram550 .sg-axis550', '#searchBuilder487 output'];
  const runs = {};
  for (const size of [16, 24, 32]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } });
    await boot();
    await p.waitForTimeout(600);
    runs[size] = await p.evaluate((sel) => {
      const r = { docFs: parseFloat(getComputedStyle(document.documentElement).fontSize), sizes: {}, vw: innerWidth, bodyScroll: document.body.scrollWidth };
      for (const s of sel) { const el = document.querySelector(s); r.sizes[s] = el ? Math.round(parseFloat(getComputedStyle(el).fontSize) * 10) / 10 : null; }
      return r;
    }, SEL);
    assert.ok(Math.abs(runs[size].docFs - size) < 0.6, 'the ' + size + 'px default took effect (documentElement reports ' + runs[size].docFs + ')');
  }
  for (const s of SEL) {
    const a = runs[16].sizes[s], b = runs[24].sizes[s], d = runs[32].sizes[s];
    assert.ok(a !== null, s + ' is in the page at load');
    assert.ok(Math.abs(b / a - 1.5) < 0.06, s + ' follows a 24px default (' + a + ' -> ' + b + ')');
    assert.ok(Math.abs(d / a - 2) < 0.08, s + ' follows a 32px default (' + a + ' -> ' + d + ')');
  }
  assert.ok(runs[32].bodyScroll <= runs[32].vw + 0.5, 'no sideways overflow at a 32px default (body ' + runs[32].bodyScroll + ' of ' + runs[32].vw + ')');
  console.log('PASS px text follows the browser default, and the page stays inside the screen at 32');
  for (const s of SEL) console.log('  ' + s.padEnd(32) + ' 16:' + runs[16].sizes[s] + '  24:' + runs[24].sizes[s] + '  32:' + runs[32].sizes[s]);
  console.log('  body scrollWidth 16/24/32: ' + runs[16].bodyScroll + '/' + runs[24].bodyScroll + '/' + runs[32].bodyScroll + ' of ' + runs[32].vw);
});
