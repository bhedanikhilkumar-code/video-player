#!/usr/bin/env python3
# Round 13373 (w11): VP_GUARD_SAMPLE=0 runs almost every node guard, because the rotation room goes negative and
# ordered[:-1] is every candidate but the last. Zero is the obvious way to say "run none", so it must mean none.
import glob, hashlib, os, subprocess, sys
ROUND = os.environ.get('VP_ROUND') or '13373'

HELP_OLD = """GUARD_SAMPLE = int(os.environ.get('VP_GUARD_SAMPLE', '24'))"""
HELP_NEW = """# Round ROUNDNUM (w11): 0 is not "off" in the sense of "cheapest" - it is the cap, so 0 means no node guard is sampled,
# and the same holds for VP_BROWSER_SAMPLE below. The two used to disagree: 0 ran almost every node guard (the rotation room
# went negative and ordered[:-1] is everything but the last) while 0 browser guards ran none. Someone will type 0 meaning
# "skip this", so both flags now read 0 the same way and the sentence is here where the flag is read.
GUARD_SAMPLE = int(os.environ.get('VP_GUARD_SAMPLE', '24'))"""

LIMIT_OLD = """    limit = GUARD_SAMPLE if limit is None else limit
    if len(candidates) <= limit:"""
LIMIT_NEW = """    # Round ROUNDNUM (w11): the cap is a cap, including zero. Before this, limit 0 fell through to the split below, where
    # name_room floored at 1 and rot_room went to -1 - and ordered[:-1] is every candidate but the last, so asking for no
    # guards ran nearly all of them (measured: 41 guards, 1310 s of declared budgets, refused at the finish).
    limit = max(0, GUARD_SAMPLE if limit is None else limit)
    if limit <= 0:
        return [], [], [], [c[1] for c in candidates]
    if len(candidates) <= limit:"""

ROOM_OLD = """    name_room = min(len(matched), max(1, (limit * 2 + 2) // 3))
    ordered = sorted(rest, key=lambda c: hashlib.sha1((c[1] + '\\0' + seed).encode('utf-8')).hexdigest())
    rot_room = limit - name_room"""
ROOM_NEW = """    # Round ROUNDNUM (w11): with one slot and no name match, name_room must be 0 so the rotation gets the slot; with one
    # slot and a name match the name takes it. Neither room can go below zero, which is what made 0 the worst case.
    name_room = min(len(matched), max(0, (limit * 2 + 2) // 3))
    ordered = sorted(rest, key=lambda c: hashlib.sha1((c[1] + '\\0' + seed).encode('utf-8')).hexdigest())
    rot_room = max(0, limit - name_room)"""

BROWSER_OLD = """    return ordered[:BROWSER_SAMPLE], ordered[BROWSER_SAMPLE:]"""
BROWSER_NEW = """    # Round ROUNDNUM (w11): the same reading of 0 as the node sample - a cap of zero runs nothing, never a negative slice.
    cap = max(0, BROWSER_SAMPLE)
    return ordered[:cap], ordered[cap:]"""

DOC_OLD = """- Set `VP_GUARD_SAMPLE` to a stated number when the gate would otherwise not fit, and **say the number and the reason in the landing's
  message**. A reduced sample is a measurement with a denominator, not a quiet skip."""
DOC_NEW = """- Set `VP_GUARD_SAMPLE` to a stated number when the gate would otherwise not fit, and **say the number and the reason in the landing's
  message**. A reduced sample is a measurement with a denominator, not a quiet skip.
- **0 is not "off": for guards it is the worst case, for browser guards it is none.** Both are caps, so a cap of zero samples
  nothing - but until round ROUNDNUM the node sample read 0 as *almost every guard* (a negative rotation room sliced every
  candidate but the last), which is the opposite of what anyone typing it means. The sentence to remember is the one above
  this bullet; the shape that actually fits a 120 s call is `VP_GUARD_SAMPLE=1 VP_BROWSER_SAMPLE=0`."""


def patch(path, old, new, label):
    s = open(path, encoding='utf8').read()
    if new.replace('ROUNDNUM', ROUND) in s:
        print('apply: %s already applied' % label)
        return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old)))
        return 2
    open(path, 'w', encoding='utf8').write(s.replace(old, new.replace('ROUNDNUM', ROUND)))
    print('apply: %s done' % label)
    return 0


if __name__ == '__main__':
    for old, new, label, path in ((HELP_OLD, HELP_NEW, 'the flag comment says what zero means', 'scripts/land.py'),
                                  (LIMIT_OLD, LIMIT_NEW, 'a cap of zero samples nothing', 'scripts/land.py'),
                                  (ROOM_OLD, ROOM_NEW, 'neither room can go below zero', 'scripts/land.py'),
                                  (BROWSER_OLD, BROWSER_NEW, 'the browser cap reads zero the same way', 'scripts/land.py'),
                                  (DOC_OLD, DOC_NEW, 'the guard-discipline page carries the sentence', 'docs/guard-discipline.md')):
        rc = patch(path, old, new, label)
        if rc:
            sys.exit(rc)
    r = subprocess.run([sys.executable, '-c', 'import ast;ast.parse(open("scripts/land.py").read())'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: scripts/land.py does not parse: ' + (r.stderr or r.stdout).strip())
        sys.exit(3)
    print('apply: scripts/land.py parses')
