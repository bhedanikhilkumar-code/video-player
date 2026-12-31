#!/usr/bin/env python3
"""Round 14095 (downloader): two guards that stopped measuring what they name.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14095.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14095'
G1 = 'tests/round13953-a-fourth-download-waits-its-turn_test.py'
G2 = 'tests/round13951-a-trim-is-measured-after-the-cut_test.py'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


# 1. the queue guard posts distinct requests again
t = read(G1)
if 'https://unit.invalid/v%d' not in t:
    t = once(t, """    def post(self):
        return self.client.post('/tasks', json={'type': 'download', 'url': 'https://unit.invalid/v', 'kind': 'video'})""",
             """    def post(self):
        # Round 14095 (downloader): each post is its own request. Round 13990 made an identical download body answer with the task
        # already doing it, so identical posts are one task now - which is what that round wanted, and it left this guard
        # measuring a queue of one. A distinct url is a distinct request, which is what queueing is about.
        self.n = getattr(self, 'n', 0) + 1
        return self.client.post('/tasks', json={'type': 'download', 'url': 'https://unit.invalid/v%d' % self.n, 'kind': 'video'})""",
             'the queue guard: distinct requests')
    t = once(t, "        b.check_url = lambda u: 'https://unit.invalid/v'",
             """        # Round 14095 (downloader): the stub hands back the url it was given. It used to hand back one fixed url for every
        # request, which round 13990's reuse now reads as the same request posted again - so the guard saw one task where it was
        # measuring a queue.
        b.check_url = lambda u: u""", 'the queue guard: the destination stub')
    write(G1, t)
    print('prep: %s posts distinct requests' % G1)
else:
    print('prep: %s already posts distinct requests' % G1)

# 2. the trim guard's slot stub can take a slot
t = read(G2)
if 'def acquire(self, *a, **k):' not in t:
    t = once(t, """        class Slots:
            def release(self):
                pass""",
             """        class Slots:
            # Round 14095 (downloader): run() takes the slot itself since round 13953 moved it into the thread, so the stub needs
            # acquire() as well as release(). Without it the guard failed on an AttributeError that said nothing about the trim
            # it is named for.
            def acquire(self, *a, **k):
                return True

            def release(self):
                pass""", 'the trim guard: the slot stub')
    write(G2, t)
    print('prep: %s stubs a slot that can be taken' % G2)
else:
    print('prep: %s already stubs a working slot' % G2)

# 3. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14095 (downloader lane)' not in note:
    section = '''
## Round 14095 (downloader lane): two guards that stopped measuring what they name

Both came out of the full guard sweep (2426 guards, chunked from 439). Neither was the app misbehaving; each had quietly stopped
testing the thing it is named for, and each went red for a reason that had nothing to do with its subject.

`tests/round13953-a-fourth-download-waits-its-turn` posted the same download body four times and stubbed `check_url` to hand back one
fixed url for every request. Round 13990 makes an identical download request answer with the task already doing it, so the guard was
measuring a queue of one - "1 != 3" - while the queueing it exists to protect was working. It posts distinct urls now, and the
destination stub returns the url it was given.

`tests/round13951-a-trim-is-measured-after-the-cut` stubbed `JOBS` with a class that had `release()` only. Round 13953 moved the slot
into the task's own thread, so `run()` calls `JOBS.acquire()` and the stub raised `AttributeError: 'Slots' object has no attribute
'acquire'` before any trim was measured. The stub takes a slot now.

Both red on the base for exactly those reasons, both green with the fix. Tooling round: no app code changes, no version, nothing
published.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 4. the plan - a tooling round
FILES = ['rounds/NUMBERS.md', 'scripts/prep-14095.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G1, G2]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14095.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md', module, base] + FILES + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
