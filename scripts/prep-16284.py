#!/usr/bin/env python3
"""Round 16284 (w15): a history match the cap set aside is counted in both orderings."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16284-a-held-history-match-is-counted.browser.cjs'
STAGED = '.w15-guard-16284.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16284.py', 'patch-module-16284.py', 'scripts/land-16284.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK1 = 'var heldO395 = histHeldNow395().filter(function (x) { return libSearchHit202(x, qO395); });'
ADD1 = MARK1 + '\n    window.__vpHeldOfferCount16284 = heldO395.length;'

MARK2 = 'pO395.textContent = T("{k} older entries match this word").replace("{k}", heldO395.length);'
ADD2 = '''/* Round 16284 (w15): this line said "1 older entries match this word" for a single one. */
    pO395.textContent = heldO395.length === 1 ? T("1 older entry matches this word") : T("{k} older entries match this word").replace("{k}", heldO395.length);'''

MARK3 = '    qfHid5634Last = qfHid5634;'
ADD3 = '''    /* Round 16284 (w15): round 15549 corrected this summary from the offer note, but the note is drawn once when the box
       crosses empty-to-word and the summary is repainted by everything after it - so typing the word first and then
       picking the History scope left the line saying "Nothing matches. Try another word." over a Show them chip that
       offered the very match. The line is corrected here, after it is written, from the count the note on screen holds,
       so the two surfaces always name the same rows. */
    try {
      var msgN16284 = document.getElementById("libSearchMsg");
      var noteN16284 = document.querySelector(".hist-held-note");
      var heldN16284 = window.__vpHeldOfferCount16284;
      if (msgN16284 && noteN16284 && heldN16284 && /^Nothing matches\\./.test(String(msgN16284.textContent || "").trim())) {
        msgN16284.textContent = heldN16284 === 1 ? T("1 older entry matches this word") : T("{k} older entries match this word").replace("{k}", heldN16284);
      }
    } catch (eN16284) {}
    qfHid5634Last = qfHid5634;'''

MARK5 = 'msgW27.textContent = T("{k} older entries match this word").replace("{k}", heldO395.length);'
ADD5 = 'msgW27.textContent = heldO395.length === 1 ? T("1 older entry matches this word") : T("{k} older entries match this word").replace("{k}", heldO395.length);'

MARK4 = '"{k} older entries match this word":'
ADD4 = '"1 older entry matches this word": ["\\u0907\\u0938 \\u0936\\u092c\\u094d\\u0926 \\u0938\\u0947 1 \\u092a\\u0941\\u0930\\u093e\\u0928\\u0940 \\u092a\\u094d\\u0930\\u0935\\u093f\\u0937\\u094d\\u091f\\u093f \\u092e\\u093f\\u0932\\u0924\\u0940 \\u0939\\u0948", "\\u0a86 \\u0ab6\\u0aac\\u0acd\\u0aa6 \\u0ab8\\u0abe\\u0aa5\\u0ac7 1 \\u0a9c\\u0ac2\\u0aa8\\u0ac0 \\u0a8f\\u0aa8\\u0acd\\u0a9f\\u0acd\\u0ab0\\u0ac0 \\u0aae\\u0ab3\\u0ac7 \\u0a9b\\u0ac7"],\n   ' + MARK4

base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0)
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)

p = os.path.join(cwd, base_b1)
s = open(p, encoding='utf-8').read()
if 'vpHeldOfferCount16284' in s:
    print('prep: the line already counts the held matches')
else:
    for mark, add, name in ((MARK1, ADD1, 'held count'), (MARK2, ADD2, 'note sentence'), (MARK5, ADD5, 'round 15549 correction'), (MARK3, ADD3, 'summary line'), (MARK4, ADD4, 'singular key')):
        n = s.count(mark)
        if n != 1:
            raise SystemExit('prep: the %s anchor appears %d times, expected 1' % (name, n))
        s = s.replace(mark, add, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: a held history match is counted in both orderings in ' + base_b1)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

shutil.copyfile(os.path.join(cwd, STAGED), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
print('prep: the guard is in place')

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16284' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16284.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16284')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
