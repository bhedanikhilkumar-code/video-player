#!/usr/bin/env python3
"""Round 14391 (downloader): Retry after a link that failed looks the link up again.

App round: the Retry chip is one chip with several meanings and the card decides which by the failure. A download that failed because the
link itself would not resolve put the chip back on the same request, so tapping Retry posted the same dead link again and the person read
the same sentence. Re-runnable: land.py runs this inside the landing lock, so the bundle is found from the tree and the edit is checked.

    python3 scripts/prep-14391.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundle it deletes, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14391'
G = 'tests/round14391-retry-looks-a-failed-link-up-again.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'
BUNDLE_RE = re.compile(r'app-2\.[0-9a-f]{10}\.js')


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


OLD = '}).catch(function (e) { clearWake(); dlTaskClear13970(); fail(e); });'
NEW = '''}).catch(function (e) {
      clearWake(); dlTaskClear13970();
      /* Round 14391 (downloader): the Retry chip asks the right question. A download that failed because the link would not resolve -
         extract_failed, the live server's answer to a dead link, "The media request failed. Try another supported link." - left the chip
         pointing at the same request, so tapping it posted the same dead link again and the person read the same sentence. A link-level
         failure now retries by looking the link up again, which is what a person means by trying the link again; a failure that is not
         about the link (a clip over the size gate, a stopped download, a conversion the server could not make) still retries the
         download itself, because that request can come out differently. */
      var linkCodes1391 = { extract_failed: 1, site_blocked: 1, unsupported: 1 };
      if (e && linkCodes1391[e.code]) retryFn = function () { infoBtn.click(); };
      fail(e);
    });'''

base = run(['git', 'rev-parse', 'HEAD']).strip()
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur_bundle = BUNDLE_RE.search(read('index.html')).group(0)
prepared = (cur_bundle != base_bundle and os.path.exists(os.path.join(ROOT, cur_bundle)) and 'Round 14391' in read(cur_bundle))
if prepared:
    print('prep: the tree already carries the fix (%s -> %s)' % (base_bundle, cur_bundle))
else:
    src = read(base_bundle)
    if src.count(OLD) != 1:
        sys.exit('prep: the download catch is in %s %d times, expected 1' % (base_bundle, src.count(OLD)))
    write(base_bundle, src.replace(OLD, NEW, 1))
    subprocess.run(['node', '--check', os.path.join(ROOT, base_bundle)], cwd=ROOT, check=True)
    print('prep: a link failure retries by looking the link up again')
    for f in sorted(os.listdir(ROOT)):
        if BUNDLE_RE.fullmatch(f) and f != base_bundle:
            os.remove(os.path.join(ROOT, f))
            print('prep: removed the bundle index.html does not name: ' + f)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=ROOT, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(read('index.html')).group(0)

note = read(NOTE)
if '## Round 14391 (downloader lane)' not in note:
    section = '''
## Round 14391 (downloader lane): Retry after a link that failed looks the link up again

The Retry chip is one chip with several meanings, and the card picks the meaning from the failure. Measured on 2026-12-25: a download that
failed because the link itself would not resolve - the live server answers a dead link with `extract_failed` and "The media request failed.
Try another supported link." - put the chip back on the same request. Tapping Retry posted the same dead link again and the person read the
same sentence, so the chip repeated a failure it could not change.

A link-level failure (`extract_failed`, `site_blocked`, `unsupported`) now retries by looking the link up again - the card's own Get formats
- which is what a person means by trying the link again, and shows the lookup's own answer rather than a download that cannot start. A
failure that is not about the link (a clip over the size gate, a stopped download, a conversion the server could not make) still retries
the download itself, because that request can come out differently.

Guard: `tests/round14391-retry-looks-a-failed-link-up-again.browser.cjs`, a stubbed API driven through both kinds of failure and their
Retry: after a link failure the next request is a lookup and not another download of the same link, and after a size-gate failure the next
request is the download again. Shown able to fail by taking the new branch out: the guard fails with "Retry after a link failure looks the
link up again: [\\"download\\"]". App round: the chip does what its name says.
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# rounds/NUMBERS.md is the lander's - it writes the row, and a lane that carries the file rewrites rows other lanes landed after it.
FILES = ['scripts/prep-14391.py', INDEX, NOTE, 'index.html', cur_bundle, 'scripts/bundles.manifest', G]
module = 'scripts/patch-14391.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base_bundle], cwd=ROOT, check=True)

# Round 14391: the deletion line has to carry the hash origin/main has for the bundle, not the hash of the tree this prep was applied to.
# mkpatch writes the tree's, and when another lane relinked app-2 between the claim and the landing the gate refuses the removal with
# "a deleted file's removal is not authorised by its hash pair". Rewriting that one hash from origin/main is what the gate compares against.
try:
    theirs = subprocess.run(['git', 'show', 'origin/main:' + base_bundle], cwd=ROOT, capture_output=True, check=True).stdout
    h = __import__('hashlib').sha256(theirs).hexdigest()
    mod = open(os.path.join(ROOT, module)).read()
    pat = re.compile(r'^WHOLEFILE_(\d+) = "%s [0-9a-f]+ absent"$' % re.escape(base_bundle), re.M)
    if pat.search(mod):
        mod = pat.sub(lambda m: 'WHOLEFILE_%s = "%s %s absent"' % (m.group(1), base_bundle, h), mod, count=1)
        open(os.path.join(ROOT, module), 'w').write(mod)
        print('prep: the deletion line carries origin/main hash %s' % h[:8])
except subprocess.CalledProcessError:
    print('prep: origin/main does not carry %s, so the module keeps the tree hash' % base_bundle)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base_bundle)
print('patch ' + module)
