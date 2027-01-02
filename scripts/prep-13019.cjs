// Round 13019 (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads. No fetch, no reset: land.py
// takes the lock first and hands this the tree at the base the landing chose, then adopts the base printed here.
//
// The defect: "Removed from the queue." (app-2) and "This file was picked from your device, ..." (app-3) carried their Hindi
// and Gujarati rows inside the one function that says each of them, assigned on the way to the T() call, so the dictionary
// held neither until that path had run and a cold lookup - what tests/round10380 makes for every literal - read English.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execSync } = require('child_process');
const cwd = path.resolve(process.argv[2] || process.cwd());
const run = (c) => execSync(c, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const base = run('git rev-parse HEAD');
const html = () => fs.readFileSync(cwd + '/index.html', 'utf8');
const named = (n) => (html().match(new RegExp('src="(app-' + n + '\\.[0-9a-f]+\\.js)"')) || [])[1];
const old = { 1: named(1), 2: named(2), 3: named(3) };
if (!old[1] || !old[2] || !old[3]) throw new Error('index.html does not name all three bundles');

const ROW_A = '"Removed from the queue.": ["\\u0915\\u0924\\u093e\\u0930 \\u0938\\u0947 \\u0939\\u091f\\u093e\\u092f\\u093e \\u0917\\u092f\\u093e.", "\\u0a95\\u0aa4\\u0abe\\u0ab0\\u0aae\\u0abe\\u0a82\\u0aa5\\u0ac0 \\u0a95\\u0abe\\u0aa2\\u0ac0 \\u0aa8\\u0abe\\u0a96\\u0acd\\u0aaf\\u0ac1\\u0a82."]';
const ROW_B = '"This file was picked from your device, so it cannot be reopened after a reload. Pick {f} again to carry on.": ["\\u092f\\u0939 \\u092b\\u093c\\u093e\\u0907\\u0932 \\u0906\\u092a\\u0915\\u0947 \\u0921\\u093f\\u0935\\u093e\\u0907\\u0938 \\u0938\\u0947 \\u091a\\u0941\\u0928\\u0940 \\u0917\\u0908 \\u0925\\u0940, \\u0907\\u0938\\u0932\\u093f\\u090f \\u0930\\u0940\\u0932\\u094b\\u0921 \\u0915\\u0947 \\u092c\\u093e\\u0926 \\u0907\\u0938\\u0947 \\u092b\\u093f\\u0930 \\u0928\\u0939\\u0940\\u0902 \\u0916\\u094b\\u0932\\u093e \\u091c\\u093e \\u0938\\u0915\\u0924\\u093e. \\u0906\\u0917\\u0947 \\u092c\\u0922\\u093c\\u0928\\u0947 \\u0915\\u0947 \\u0932\\u093f\\u090f {f} \\u092b\\u093f\\u0930 \\u0938\\u0947 \\u091a\\u0941\\u0928\\u0947\\u0902.", "\\u0a86 \\u0aab\\u0abe\\u0a87\\u0ab2 \\u0aa4\\u0aae\\u0abe\\u0ab0\\u0abe \\u0aa1\\u0abf\\u0ab5\\u0abe\\u0a87\\u0ab8\\u0aae\\u0abe\\u0a82\\u0aa5\\u0ac0 \\u0aaa\\u0ab8\\u0a82\\u0aa6 \\u0a95\\u0ab0\\u0ac0 \\u0ab9\\u0aa4\\u0ac0, \\u0a8f\\u0a9f\\u0ab2\\u0ac7 \\u0ab0\\u0ac0\\u0ab2\\u0acb\\u0aa1 \\u0aaa\\u0a9b\\u0ac0 \\u0aa4\\u0ac7 \\u0aab\\u0ab0\\u0ac0 \\u0a96\\u0ac2\\u0ab2\\u0ac0 \\u0ab6\\u0a95\\u0aa4\\u0ac0 \\u0aa8\\u0aa5\\u0ac0. \\u0a86\\u0a97\\u0ab3 \\u0ab5\\u0aa7\\u0abe\\u0ab0\\u0ab5\\u0abe {f} \\u0aab\\u0ab0\\u0ac0 \\u0aaa\\u0ab8\\u0a82\\u0aa6 \\u0a95\\u0ab0\\u0acb."]';

const bodies = { 1: fs.readFileSync(cwd + '/' + old[1], 'utf8'), 2: fs.readFileSync(cwd + '/' + old[2], 'utf8'), 3: fs.readFileSync(cwd + '/' + old[3], 'utf8') };
const marked = [1, 2, 3].map(function (n) { return bodies[n].indexOf('Round 13019 (w2)') >= 0; });
if (marked.every(Boolean)) {
  // Second run, the one land.py makes inside the lock. Two shapes arrive here: the bundle was edited AND renamed (done), or
  // it was edited and the relink never happened (not done - fall through to the relink with the edits skipped). The plan the
  // first run printed is in the patch module; if index.html already names that renamed bundle, reprint the plan and touch
  // nothing, so two runs print the same plan and the same patch hash.
  const modPath = cwd + '/scripts/patch-13019.py';
  if (fs.existsSync(modPath)) {
    const decl = fs.readFileSync(modPath, 'utf8').split('\n')
      .map(function (l) { return /^(?:WHOLEFILE|BASEFILE)_\d+ = "([^"]+)"/.exec(l); })
      .filter(Boolean)
      .map(function (m) { const p2 = m[1].split(' '); return { path: p2[0], before: p2[1], after: p2[2] || p2[1] }; });
    const planned = decl.filter(function (d) { return d.after !== 'absent'; }).map(function (d) { return d.path; });
    const plannedDel = decl.filter(function (d) { return d.after === 'absent'; }).map(function (d) { return d.path; });
    // The module never declares itself; the first run's plan carries it, so the reprinted plan does too.
    if (planned.indexOf('scripts/patch-13019.py') < 0) planned.push('scripts/patch-13019.py');
    const plannedBundle = planned.filter(function (f) { return /^app-1\.[0-9a-f]{10}\.js$/.test(f); })[0];
    if (decl.length) {
      console.log('prep: the tree already carries this round, renamed and all; reprinting the first run\'s plan');
      console.log('base ' + base);
      console.log('files ' + planned.join(' '));
      console.log('delete ' + plannedDel.join(' '));
      console.log('patch scripts/patch-13019.py');
      process.exit(0);
    }
    console.log('prep: the round is in the bundle but the relink never happened - relinking, not re-editing');
  } else {
    console.log('prep: the round is in the bundle but there is no patch module yet - relinking');
  }
}else if (marked.some(Boolean)) throw new Error('the round is in only some of app-1/app-2/app-3 - refusing to apply it twice');
else {
  const anchor = 'var TR_MSG = {\n';
  if (bodies[1].split(anchor).length - 1 !== 1) throw new Error('app-1 TR_MSG literal not found exactly once');
  bodies[1] = bodies[1].replace(anchor, anchor +
    '    // Round 13019 (w2): these two sentences used to carry their rows inside the one function that says each of them,\n' +
    '    // assigned on the way to the T() call, so the dictionary held neither until that path ran - a cold lookup, which is\n' +
    '    // what the page-wide translation sweep makes, read the English key back. They live with the dictionary now.\n' +
    '    ' + ROW_A + ',\n    ' + ROW_B + ',\n');
  const old2 =
'  // The one new sentence this round needs, added when it is first used: TR_MSG is not defined yet where this file starts,\n' +
'  // and a top-level Object.assign here threw "TR_MSG is not defined" on load - measured, the page still booted and the\n' +
'  // whole download card was dead.\n' +
'  function qSrRemoved() {\n' +
'    if (typeof TR_MSG === "object" && TR_MSG && !TR_MSG["Removed from the queue."]) {\n' +
'      Object.assign(TR_MSG, {\n        ' + ROW_A + '\n      });\n    }\n' +
'    return T("Removed from the queue.");\n  }';
  const new2 =
'  // Round 13019 (w2): the row lives in app-1\'s TR_MSG with the rest of the dictionary now, so the sentence answers in\n' +
'  // Hindi and Gujarati before this path has ever run. It used to be assigned here, on the way to the T() call, because a\n' +
'  // top-level assign in this file threw "TR_MSG is not defined" on load.\n' +
'  function qSrRemoved() {\n    return T("Removed from the queue.");\n  }';
  if (bodies[2].split(old2).length - 1 !== 1) throw new Error('app-2 lazy row not found exactly once');
  bodies[2] = bodies[2].replace(old2, new2);
  const start = 'function boot() {\n    try { Object.assign(TR_MSG, {';
  const i = bodies[3].indexOf(start);
  if (i < 0 || bodies[3].split(start).length - 1 !== 1) throw new Error('app-3 lazy row not found exactly once');
  const tail = '} catch (e0) {}\n';
  const end = bodies[3].indexOf(tail, i);
  if (end < 0) throw new Error('app-3 lazy row has no closing catch');
  bodies[3] = bodies[3].slice(0, i) +
    'function boot() {\n' +
    '    // Round 13019 (w2): the row lives in app-1\'s TR_MSG with the rest of the dictionary now, so the sentence answers in\n' +
    '    // Hindi and Gujarati before this note has ever been raised. It used to be assigned here, on the way to the T() call.\n' +
    bodies[3].slice(end + tail.length);
  for (const n of [1, 2, 3]) { fs.writeFileSync(cwd + '/' + old[n], bodies[n]); execSync('node --check ' + JSON.stringify(cwd + '/' + old[n]), { stdio: 'inherit' }); }
  console.log('prep: both rows are in app-1\'s dictionary and the two lazy assigns are gone');
}

// A reset to the base leaves the renamed bundle behind as an untracked file; delete those before relinking, so the tree
// carries exactly one bundle per number and the relink cannot refuse on a file index.html does not name.
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-[123]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (f === old[1] || f === old[2] || f === old[3]) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) {}
  if (!tracked) { fs.unlinkSync(f); console.log('prep: removed stale ' + f); }
}

const now = {};
for (const n of [1, 2, 3]) {
  const body = fs.readFileSync(cwd + '/' + old[n], 'utf8');
  const want = 'app-' + n + '.' + crypto.createHash('sha1').update(body).digest('hex').slice(0, 10) + '.js';
  if (want === old[n]) { now[n] = want; continue; }
  fs.writeFileSync(cwd + '/' + want, body); fs.unlinkSync(cwd + '/' + old[n]); now[n] = want;
  console.log('renamed ' + old[n] + ' -> ' + want);
}
let page = html();
for (const n of [1, 2, 3]) if (now[n] !== old[n]) { if (page.indexOf('"' + old[n] + '"') < 0) throw new Error('index.html does not point at ' + old[n]); page = page.replace('"' + old[n] + '"', '"' + now[n] + '"'); }
fs.writeFileSync(cwd + '/index.html', page);
{
  const manPath = cwd + '/scripts/bundles.manifest';
  const man = fs.readFileSync(manPath, 'utf8').split('\n').map(function (line) {
    const parts = line.trim().split(' ');
    for (const n of [1, 2, 3]) if (parts[0] === old[n]) return now[n] + ' ' + now[n].split('.')[1];
    return line;
  }).join('\n');
  fs.writeFileSync(manPath, man);
}
for (const n of [1, 2, 3]) if (named(n) !== now[n]) throw new Error('index.html names ' + named(n) + ' for app-' + n);
for (const f of fs.readdirSync(cwd)) {
  if (!/^app-[123]\.[0-9a-f]{10}\.js$/.test(f)) continue;
  if (f === now[1] || f === now[2] || f === now[3]) continue;
  let tracked = false;
  try { execSync('git ls-files --error-unmatch ' + JSON.stringify(f), { cwd, stdio: 'ignore' }); tracked = true; } catch (e) {}
  if (!tracked) { fs.unlinkSync(f); console.log('prep: removed stray ' + f); }
}

const NOTE_HEAD = '## Round 13019 (w2): the two sentences that only knew their words after they were said\n';
const NOTE = NOTE_HEAD + `
\`tests/round10380\` was red on main on four lines nobody owned - both languages of two sentences: "Removed from the queue."
(app-2, the download queue's single-link removal) and "This file was picked from your device, so it cannot be reopened after
a reload. Pick {f} again to carry on." (app-3, the note a reload raises when it drops a picked device file).

Both rows existed, and both were registered lazily: app-2's \`qSrRemoved()\` assigned the row and then called \`T()\`, with a
comment saying a top-level assign there threw "TR_MSG is not defined" on load; app-3's \`boot()\` did the same inside a \`try\`.
So the dictionary held neither sentence until the path that says it had run, and the sweep - which calls \`window.T(key)\` cold
for every literal in the page - read the English key back in Hindi and Gujarati.

No person was seeing English: each sentence has exactly one \`T()\` call and it sits after its own registration. What was real
is the fragility. A second caller of either literal, from any path that does not run that registration first, would show
English while this sweep stayed green, because the sweep cannot see a row that is assigned inside a function.

The repair moves both rows into app-1's \`TR_MSG\` literal, where the dictionary is built, and deletes the two lazy assigns. The
\`T()\` call sites are untouched, each sentence keeps one writer, and the sweep is unchanged and strict: no exception, no "a
row exists somewhere in the source" rule, which would have passed a row living in dead code.

Guard: \`tests/round13019-the-two-lazy-sentences-answer-cold.browser.cjs\` reads both sentences cold in Hindi and Gujarati, with
the words written out in the test rather than read back out of the dictionary the page also reads. Red on the base on the
first Hindi line ("+ 'Removed from the queue.' / - 'कतार से हटाया गया.'"), green with the repair. Its detector proves itself
first: a sentence no row carries must come back as itself in each language. And \`tests/round10380\` goes from red to green.

The general form: a row registered by the code that says it is invisible to any check that reads the dictionary cold - and the
check is the one that would have caught the second caller.
`;
{
  const notePath = cwd + '/docs/lane-notes/w2.md';
  const have = fs.readFileSync(notePath, 'utf8');
  if (have.indexOf(NOTE_HEAD) >= 0) console.log('prep: w2.md already carries this section');
  else { fs.writeFileSync(notePath, have.replace(/\s*$/, '\n') + '\n' + NOTE); console.log('prep: appended the section to docs/lane-notes/w2.md'); }
}

const files = ['index.html', now[1], now[2], now[3], 'scripts/bundles.manifest', 'docs/lane-notes/w2.md',
  'scripts/prep-13019.cjs', 'scripts/land-13019.sh',
  'tests/round13019-the-two-lazy-sentences-answer-cold.browser.cjs', 'scripts/patch-13019.py'];
const moduleArgs = files.filter(function (f) { return f !== 'scripts/patch-13019.py'; }).concat([old[1], old[2], old[3]]);
execSync('python3 scripts/mkpatch.py scripts/patch-13019.py ' + JSON.stringify(base) + ' ' + moduleArgs.map(function (f) { return JSON.stringify(f); }).join(' '), { cwd, stdio: 'inherit', maxBuffer: 1 << 28 });
console.log('base ' + base);
console.log('files ' + files.join(' '));
console.log('delete ' + old[1] + ' ' + old[2] + ' ' + old[3]);
console.log('patch scripts/patch-13019.py');
