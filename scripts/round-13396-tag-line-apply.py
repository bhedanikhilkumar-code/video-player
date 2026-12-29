#!/usr/bin/env python3
# Round 13396 (w11): the tag publish is ~10 s of three calls that said nothing until all three finished, so a cut inside it
# read as a merge with no tag - and the lines that do exist are unflushed, so a killed process loses them too.
import subprocess, sys
ROUND = '13396'

ANNOUNCE_OLD = """    root = os.environ.get('VP_REPO_DIR') or os.getcwd()
    if signed_tag_push(tag, merge_sha, tok, root):"""
ANNOUNCE_NEW = """    # Round ROUNDNUM (w11), from main: the publish is three network calls - the local signed `git tag -s`, the push of that ref
    # (or, with no signing key, the API tag object and its ref), then the workflow dispatch - and it said nothing until all
    # three finished. Two of tonight's landings were cut inside that window (13376 at 21:47, 13393 at 22:45) and their logs read
    # as a merge with no tag, which is why a lane published the tag again by hand. The line below is printed before the first
    # call, so a cut inside the publish reads as an unfinished line rather than as a silence.
    print('land: publishing tag %s on %s - the tag, its ref and the release dispatch are the next calls; a cut from here '
          'leaves the tag published or half-made, never missing without a trace' % (tag, merge_sha[:8]), flush=True)
    root = os.environ.get('VP_REPO_DIR') or os.getcwd()
    if signed_tag_push(tag, merge_sha, tok, root):"""

FLUSH = (
    ("""        print('land: published tag %s on %s, annotated and SIGNED with this box\\'s key' % (tag, merge_sha[:8]))""",
     """        print('land: published tag %s on %s, annotated and SIGNED with this box\\'s key' % (tag, merge_sha[:8]), flush=True)"""),
    ("""            print('land: published tag %s on %s, annotated and unsigned (this box has no signing key; release-version.mjs '
                  'takes it only because that commit is Verified)' % (tag, merge_sha[:8]))""",
     """            print('land: published tag %s on %s, annotated and unsigned (this box has no signing key; release-version.mjs '
                  'takes it only because that commit is Verified)' % (tag, merge_sha[:8]), flush=True)"""),
    ("""        print('land: MERGED-NOT-TAGGED - the merge is on origin and %s is not this landing\\'s to cut: it already points at %s, '""",
     """        print('land: MERGED-NOT-TAGGED - the merge is on origin and %s is not this landing\\'s to cut: it already points at %s, '"""),
)


def patch(path, old, new, label):
    s = open(path, encoding='utf8').read()
    if new in s:
        print('apply: %s already applied' % label)
        return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old)))
        return 2
    open(path, 'w', encoding='utf8').write(s.replace(old, new))
    print('apply: %s done' % label)
    return 0


if __name__ == '__main__':
    rc = patch('scripts/land.py', ANNOUNCE_OLD, ANNOUNCE_NEW, 'the publish announces itself before its first call')
    if rc:
        sys.exit(rc)
    s = open('scripts/land.py', encoding='utf8').read()
    # Every line in publish_release that reports what the publish did is flushed, so a killed call still says it.
    start = s.index('def publish_release(tok, merge_sha):')
    end = s.index('\ndef ', start + 10)
    body = s[start:end]
    changed = 0
    for old, new in FLUSH:
        if old in body:
            body = body.replace(old, new)
            changed += 1
    for old, new in ((  # the unsigned tag did not read back
            """            print('land: the signed tag %s did not read back, so the landing records it and carries on' % tag)""",
            """            print('land: the signed tag %s did not read back, so the landing records it and carries on' % tag, flush=True)"""),
            ("""            print('land: GitHub returned no tag object for %s, so the landing records it and carries on' % tag)""",
             """            print('land: GitHub returned no tag object for %s, so the landing records it and carries on' % tag, flush=True)"""),
            ("""            print('land: the tag %s does not read back as the object this landing made; recorded and carried on' % tag)""",
             """            print('land: the tag %s does not read back as the object this landing made; recorded and carried on' % tag, flush=True)"""),
            ("""            print('land: the tag %s could not be published (http %s); the version is recorded in %s and the landing carries '
                  'on' % (tag, e.code, NEEDS_TAG))""",
             """            print('land: the tag %s could not be published (http %s); the version is recorded in %s and the landing carries '
                  'on' % (tag, e.code, NEEDS_TAG), flush=True)""")):
        if old in body:
            body = body.replace(old, new)
            changed += 1
    if changed < 2:
        print('apply: only %d publish line(s) found to flush - the anchors have moved' % changed)
        sys.exit(3)
    open('scripts/land.py', 'w', encoding='utf8').write(s[:start] + body + s[end:])
    print('apply: %d publish lines flushed' % changed)
    r = subprocess.run([sys.executable, '-c', 'import ast;ast.parse(open("scripts/land.py").read())'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: scripts/land.py does not parse: ' + (r.stderr or r.stdout).strip())
        sys.exit(4)
    print('apply: scripts/land.py parses')
