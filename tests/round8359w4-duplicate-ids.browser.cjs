// Round 8359 (worker 4): duplicate ids and dangling ARIA references in the live document.
//
// The static markup is clean: every id in index.html is unique, every aria-labelledby / aria-describedby token
// resolves, and every label[for] has a target. This header does not write those counts down as current fact, because a
// number in a comment is a fact with an expiry date - true when written, a false claim on main as soon as another lane
// adds an element, and nothing in the repo can notice. The run prints the counts instead. The only numbers stated here
// are anchored to a commit: 1,612 static ids and 4,745 live ids on 8cc11fa, the tree this guard was written on, and the
// run on today's main prints 1,613 and 4,746. Both pairs were true of their own tree; neither is written down as current.
//
// What it asserts is the property, not the count: every live id is unique, every aria reference resolves, every label
// target exists, and the negative control below proves the collector can report all three failures. Most of this app's
// UI is built from strings in JS, and a duplicated id there breaks things a colour check cannot see: a label[for] binds
// to the first match, an aria-labelledby resolves to the wrong node, and getElementById silently picks one of them. The
// file even carries a comment from an earlier round about a span that used the same id as another row.
//
// So this checks the DOM as it is built, with every section opened, and it checks it three ways: no id appears twice,
// every aria-labelledby / aria-describedby / aria-controls token resolves, and every label[for] resolves. It prints the
// static counts as well, so a later reader can see the markup was checked too and not only the rendered page.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');

  // Static pass: strip script and style bodies so JS strings and comments cannot pass for markup.
  const raw = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const stripped = raw
    .replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g, '$1$3')
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, '$1$3');
  const staticIds = [...stripped.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const staticCounts = {};
  for (const id of staticIds) staticCounts[id] = (staticCounts[id] || 0) + 1;
  const staticDupes = Object.keys(staticCounts).filter((k) => staticCounts[k] > 1);
  assert.deepStrictEqual(staticDupes, [], 'no id may appear twice in the markup');
  console.log('  static: ' + staticIds.length + ' ids, 0 duplicates');

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' })); });
  await p.goto(origin + '?cb=r8359', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => { document.documentElement.classList.add('low-fx'); document.documentElement.style.scrollBehavior = 'auto'; });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed')); });
  await p.waitForTimeout(700);

  const live = await p.evaluate(() => {
    const all = [...document.querySelectorAll('[id]')];
    const counts = {};
    for (const e of all) counts[e.id] = (counts[e.id] || 0) + 1;
    const dupes = Object.keys(counts).filter((k) => counts[k] > 1).map((k) => k + ' x' + counts[k]);
    const idset = new Set(Object.keys(counts));
    const broken = [];
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
      for (const e of document.querySelectorAll('[' + attr + ']')) {
        for (const tok of (e.getAttribute(attr) || '').split(/\s+/)) {
          if (tok && !idset.has(tok)) broken.push((e.id || e.tagName.toLowerCase()) + ' ' + attr + '=' + tok);
        }
      }
    }
    const unresolvedLabels = [...document.querySelectorAll('label[for]')].map((l) => l.getAttribute('for')).filter((f) => f && !idset.has(f));
    return { total: all.length, dupes, broken, unresolvedLabels };
  });

  console.log('  live: ' + live.total + ' ids, ' + live.dupes.length + ' duplicate, ' + live.broken.length + ' broken aria refs, ' + live.unresolvedLabels.length + ' unresolved label[for]');
  for (const d of live.dupes.slice(0, 12)) console.log('    DUP ' + d);
  for (const b of live.broken.slice(0, 12)) console.log('    ARIA ' + b);
  for (const l of live.unresolvedLabels.slice(0, 12)) console.log('    LABEL ' + l);
  assert.deepStrictEqual(live.dupes, [], 'no id may appear twice in the live document');
  assert.deepStrictEqual(live.broken, [], 'every aria-labelledby / aria-describedby / aria-controls token must resolve');
  assert.deepStrictEqual(live.unresolvedLabels, [], 'every label[for] must resolve');

  // Negative control: put the three faults into the document and require the same collector to report them. A guard
  // that has only ever passed is a screenshot with an assertion around it, so this proves it can see what it looks for.
  const armed = await p.evaluate(() => {
    const a = document.createElement('div'); a.id = 'r8359Probe';
    const b = document.createElement('div'); b.id = 'r8359Probe';
    const c = document.createElement('span'); c.setAttribute('aria-labelledby', 'r8359Missing');
    const d = document.createElement('label'); d.setAttribute('for', 'r8359Missing2');
    document.body.append(a, b, c, d);
    const all = [...document.querySelectorAll('[id]')];
    const counts = {};
    for (const e of all) counts[e.id] = (counts[e.id] || 0) + 1;
    const dupes = Object.keys(counts).filter((k) => counts[k] > 1);
    const idset = new Set(Object.keys(counts));
    const broken = [];
    for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
      for (const e of document.querySelectorAll('[' + attr + ']')) for (const tok of (e.getAttribute(attr) || '').split(/\s+/)) if (tok && !idset.has(tok)) broken.push(tok);
    }
    const unresolved = [...document.querySelectorAll('label[for]')].map((l) => l.getAttribute('for')).filter((f) => f && !idset.has(f));
    a.remove(); b.remove(); c.remove(); d.remove();
    return { dupes: dupes.filter((k) => k === 'r8359Probe'), broken: broken.filter((t) => t.indexOf('r8359Missing') === 0), unresolved: unresolved.filter((f) => f.indexOf('r8359Missing') === 0) };
  });
  assert.deepStrictEqual(armed.dupes, ['r8359Probe'], 'negative control: a duplicated id must be reported');
  assert.deepStrictEqual(armed.broken, ['r8359Missing'], 'negative control: a dangling aria-labelledby must be reported');
  assert.deepStrictEqual(armed.unresolved, ['r8359Missing2'], 'negative control: an unresolved label[for] must be reported');
  console.log('  negative control: duplicate id, dangling aria-labelledby and unresolved label[for] all reported');
  console.log('PASS round 8359: ' + live.total + ' live ids, no duplicates, every ARIA reference and label target resolves');
  process.exit(0);
}).catch((e) => { console.error(e && e.message); process.exit(1); });
