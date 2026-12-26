#!/usr/bin/env python3
"""Apply the note draft fix on the tree the landing gave it; do not move the base."""
import hashlib
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

def apply_note_fix(source):
    def replace(old, new):
        nonlocal source
        if source.count(old) != 1:
            raise SystemExit(f'prep: expected one copy of {old[:90]!r}; got {source.count(old)}')
        source = source.replace(old, new, 1)

    replace('  var noteTimer = null, noteShown = null;', '''  var noteTimer = null, noteShown = null, notePainted14453 = "";''')
    replace('''    if (e.key !== NOTES_KEY || noteTimer) return;
    try { var incoming = JSON.parse(e.newValue || "{}"); if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return; notes = incoming; notesBaseline239 = Object.assign({}, notes);
      /* Round 10417: the other tab's write was adopted and the box was repainted over whatever the person was typing -
         measured: "half typed here" in a focused box, another tab writes for the same video, and the box reads the other
         tab's text with the typing gone. Round 10415's rule for the lyrics box, in this card: adopt the store, and repaint
         the box only when the person is not in it. While they are, the list repaints and their words stay. */
      var nb1017 = $("noteBox");
      if (nb1017 && document.activeElement === nb1017) { renderLib(); } else { renderNotes(); renderLib(); }''', '''    if (e.key !== NOTES_KEY) return;
    try { var incoming = JSON.parse(localStorage.getItem(NOTES_KEY) || "{}"); if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return; notes = incoming; notesBaseline239 = Object.assign({}, notes);
      /* Round 14453 (w12): focus alone is not an edit. A focused field that still shows its last painted text follows
         the saved note, and a real draft still stays in the box (round 10417), including one a refused write left there.
         Read the store rather than a queued event's payload, which can already be older than a later save. */
      var nb1017 = $("noteBox");
      var incoming14453 = noteShown && typeof notes[noteShown] === "string" ? notes[noteShown] : "";
      if (nb1017 && nb1017.value === notePainted14453 && nb1017.value !== incoming14453) renderNotes();
      renderLib();''')
    replace('''    if (!b || !noteShown || !notes) return;
    /* Round 12942''', '''    if (!b || !noteShown || !notes || b.value === notePainted14453) return;
    /* Round 12942''')
    replace('''    if (stored === false && !v.trim() && typeof notes[noteShown] === "string" && notes[noteShown].trim()) { b.value = notes[noteShown]; v = b.value; }''', '''    if (stored !== false) notePainted14453 = b.value;
    if (stored === false && !v.trim() && typeof notes[noteShown] === "string" && notes[noteShown].trim()) { b.value = notes[noteShown]; v = notePainted14453 = b.value; }''')
    replace('''    b.value = (key && typeof notes[key] === "string") ? notes[key] : "";
    var has = !!b.value.trim();''', '''    b.value = (key && typeof notes[key] === "string") ? notes[key] : "";
    notePainted14453 = b.value;
    var has = !!b.value.trim();''')
    return source

GUARD = 'tests/round14453-untouched-note-cannot-overwrite.browser.cjs'
BROWSER = "// Round 14453 (w12): an untouched note box must never write an older note.\nconst path = require('node:path');\nconst assert = require('node:assert/strict');\nconst harness = require('./round538-harness.cjs');\nconst fake = require('./fake-player-iframe.cjs');\nprocess.chdir(path.resolve(__dirname, '..'));\nconst vid = 'ccccccccccc';\nconst old = 'First saved note';\nconst fresh = 'New note saved in tab B';\nconst ready = async q => {\n  await q.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });\n  await q.evaluate(() => { for (const d of document.querySelectorAll('details')) d.open = true; const c = document.querySelector('#controls'); c.hidden = false; c.style.display = 'flex'; });\n  await q.locator('#queueList .lib-open').first().evaluate(b => b.click());\n  await q.waitForFunction(() => !document.querySelector('#noteBox').disabled);\n};\nconst read = q => q.evaluate(id => ({\n  value: document.querySelector('#noteBox').value,\n  active: document.activeElement === document.querySelector('#noteBox'),\n  stored: JSON.parse(localStorage.getItem('vp-notes.v1') || '{}')[id],\n  status: document.querySelector('#noteStatus').textContent,\n  events: window.noteEvents || []\n}), vid);\n(async () => {\n  await harness(async ({ p, c, origin }) => {\n    await fake.install(p);\n    await p.evaluate(({ vid, old }) => {\n      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));\n      localStorage.setItem('vp-notes.v1', JSON.stringify({ [vid]: old }));\n      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: vid, title: 'Gamma' }], hist: [], favs: [], later: [] }));\n    }, { vid, old });\n    await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p);\n    const b = await c.newPage(); await fake.install(b); await b.goto(origin, { waitUntil: 'domcontentloaded' }); await ready(b);\n    await p.evaluate(() => { window.noteEvents = []; window.addEventListener('storage', e => { if (e.isTrusted && e.key === 'vp-notes.v1') window.noteEvents.push(e.newValue); }); });\n    await p.locator('#noteBox').focus();\n    assert.equal((await read(p)).value, old);\n    await b.locator('#noteBox').fill(fresh);\n    await p.waitForFunction(() => window.noteEvents.length > 0, null, { timeout: 8000 });\n    const whileFocused = await read(p);\n    assert.equal(whileFocused.active, true, 'A is still focused but did not type');\n    assert.equal(whileFocused.stored, fresh, 'B saved its edit and A received the real storage event');\n    await p.locator('#noteBox').blur();\n    const [inA, inB] = await Promise.all([read(p), read(b)]);\n    assert.equal(inA.stored, fresh, 'an untouched blur must not write the old note back: ' + JSON.stringify({ whileFocused, inA, inB }));\n    assert.equal(inB.stored, fresh, 'B still reads its edit from storage');\n    assert.equal(whileFocused.value, fresh, 'even the focused field follows the saved note when no typing is in progress');\n    assert.equal(inA.value, fresh, 'A displays the saved note after blur');\n    assert.notEqual(inA.status, 'Note saved', 'leaving an untouched field did not claim a save');\n    if (process.env.VP_NOTE_SCREENSHOT) await p.locator('#noteBox').screenshot({ path: process.env.VP_NOTE_SCREENSHOT });\n    await p.reload({ waitUntil: 'domcontentloaded' }); await ready(p);\n    assert.equal((await read(p)).value, fresh, 'B’s edit survives A reloading');\n    // Control: a real edit still saves and appears in the other tab.\n    const after = 'An actual edit in tab A';\n    await p.locator('#noteBox').fill(after);\n    await p.locator('#noteBox').blur();\n    await b.waitForFunction(text => document.querySelector('#noteBox').value === text, after, { timeout: 8000 });\n    assert.equal((await read(b)).stored, after);\n    console.log('PASS a focused clean note follows storage and an untouched blur cannot undo another tab’s save');\n  });\n})().catch(e => { console.error(e); process.exitCode = 1; });\n"
SECTION = '## Round 14453 (w12): leaving an untouched note cannot undo a save in another tab\n\nMeasured on main with two real tabs. Tab A focused the video’s note without editing. Tab B replaced the note and saved it.\nThe native storage event reached A, but A kept the old text because the field was focused. Leaving that field then wrote the\nold text back and said "Note saved", even though nobody typed in A.\n\nThe box now remembers the text it last painted or saved, and focus or blur alone cannot turn that text into an edit. The\nstorage listener shows the latest saved text in a clean box even with focus. An actual draft stays in the box and keeps the\nexisting retry on a refused save. A successful save and an explicit revert update what the box considers unchanged.\n\nThe two-tab browser guard was red on the base when A’s unedited blur restored the old note. It proves B’s edit survives A’s\nfocus, blur and reload, then confirms a real edit in A still reaches both tabs.\n'

base = git('rev-parse', 'HEAD')
base_files = git('ls-tree', '--name-only', base).splitlines()
pattern = r'app-1\.[0-9a-f]{10}\.js'
old = [p for p in base_files if re.fullmatch(pattern, p)]
idx = (root / 'index.html').read_text(encoding='utf-8')
named = list(dict.fromkeys(re.findall(pattern, idx)))
if len(old) != 1 or len(named) != 1:
    raise SystemExit(f'prep: expected one app-1 in base and page, got {old!r} and {named!r}')
bundle = root / named[0]
if not bundle.is_file():
    raise SystemExit(f'prep: index names missing {bundle.name}')
source = bundle.read_text(encoding='utf-8')
if 'notePainted14453' not in source:
    if bundle.name != old[0]:
        raise SystemExit('prep: app-1 already changed by a different patch')
    bundle.write_text(apply_note_fix(source), encoding='utf-8')
    result = subprocess.run(['node', 'scripts/vp-relink.cjs', bundle.name], cwd=root, capture_output=True, text=True)
    if result.returncode:
        raise SystemExit('prep: vp-relink failed: ' + (result.stdout + result.stderr)[-800:])
    print('prep: relinked the bundle that refuses the stale write')
new = list(dict.fromkeys(re.findall(pattern, (root / 'index.html').read_text(encoding='utf-8'))))
if len(new) != 1 or new[0] == old[0] or new[0] in base_files or (root / old[0]).exists():
    raise SystemExit('prep: the relink needs exactly one new path and needs to retire the old path')

(root / GUARD).write_text(BROWSER, encoding='utf-8')
note = root / 'docs/lane-notes/timers.md'
body = note.read_text(encoding='utf-8')
if SECTION.splitlines()[0] not in body:
    body = body.rstrip('\n') + '\n\n' + SECTION
    note.write_text(body, encoding='utf-8')
index = root / 'docs/lane-notes.md'
text = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[timers\.md\]\(lane-notes/timers\.md\) \| (\d+) \|', text, re.M)
if not row:
    raise SystemExit('prep: missing timers row in lane index')
count = len(re.findall(r'^## ', body, re.M))
index.write_text(text[:row.start(1)] + str(count) + text[row.end(1):], encoding='utf-8')

patch = 'scripts/patch-14453.py'
files = ['index.html', new[0], 'scripts/bundles.manifest', 'docs/lane-notes/timers.md', 'docs/lane-notes.md',
         GUARD, 'scripts/prep-14453.py', 'scripts/land-14453.sh', patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files, old[0]], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-800:])
manifest = (root / patch).read_text(encoding='utf-8')
new_digest = hashlib.sha256((root / new[0]).read_bytes()).hexdigest()
old_digest = hashlib.sha256(subprocess.check_output(['git','cat-file','blob',f'{base}:{old[0]}'], cwd=root)).hexdigest()
if f'"{new[0]} absent {new_digest}"' not in manifest or f'"{old[0]} {old_digest} absent"' not in manifest:
    raise SystemExit('prep: patch must identify both bundle paths with lexically exact absent/sha256 pairs')
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + old[0])
print('patch ' + patch)
