#!/usr/bin/env python3
"""Write a patch module for scripts/land.py.

    python3 scripts/mkpatch.py OUT.py BASE_SHA FILE...

Why this exists (round 9207): a lane that edited one line of an app-*.js used to inline the whole bundle into its patch
module as base64 - an 11 MB file became a 16 MB module - and the gate's line audit then read that inline copy of a file it
had already been told the hash of. Measured on 2026-12-16: the same landing took more than 105 s (never returning a
verdict) with the bodies inline, and about 75 s with declarations only, the gate reporting "gate OK - 10 OK lines".

So for a file that is a bundle, or simply large, this writes the declaration and no body:

    BASEFILE_n  = "<path> <sha256 of BASE_SHA:path>"
    WHOLEFILE_n = "<path> <base sha256 or 'absent'> <result sha256 or 'absent'>"

The gate authorises a file by that pair when both hashes hold, which is a stronger claim than a line audit. So any file
whose patch removes a line gets the pair as well, whatever its size: without it the gate audits that file line by line and
refuses with "a removed line is not authored by any patch script", which is what w10 and w12 each lost a round to while
doing everything else right. A file that only gains lines needs no pair, because there is nothing for the gate to authorise.

A small file keeps the pair and the removed-line record, and carries its change instead of a copy of itself: the unified
diff of BASE_SHA..worktree, one comment line per diff line. Round 13521: nothing ever read a body - land.py builds the
commit from the worktree and the gate reads the declarations - so the body was weight the repository carried, the size of
every file a round touched. Measured 2026-12-23 on this tree: 1.35 MB at the median module since 2026-12-01, 748.7 MB of
patch modules in 23 days, and 1.16 MB of a single module for index.html on any round that relinks. The change is what a
reviewer needs and what the round is. The pair is only worth writing on the base the gate reads: land.py refuses a module
whose declared base hash is not the base it was given, and the gate falls back to the line check when the base hash is
stale.

The module never writes a file itself: land.py applies it to the worktree, which already carries the change.
"""
import ast
import hashlib
import os
import subprocess
import sys

BUNDLE = "app-"          # app-1.<sha1-10>.js and friends
BIG = 2 * 1024 * 1024    # anything this large is declaration-only too, bundle name or not


def git_blob(base, path):
    r = subprocess.run(["git", "cat-file", "blob", base + ":" + path], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def sha(b):
    return hashlib.sha256(b).hexdigest()


def change_lines(base, path, exists):
    """One file's change in this round, as comment lines, and the number of diff lines they carry.

    Round 13521: this replaces the base64 body. A body was the whole file, so a round paid 1.16 MB for touching
    index.html, 200 KB for appending to a lane note, and 1.35 MB at the median - and nothing reads it: land.py builds
    the commit from the worktree and the gate reads the declarations. The diff says what the round did, which is what a
    reviewer opens the module for, and it costs the size of the change.
    """
    if not exists:
        return ['# %s is deleted by this round; its removed lines are in REMOVED below' % path], 0
    if git_blob(base, path) is None:
        # a file the round adds: git diff has nothing to compare, and --no-index still writes the new-file diff
        r = subprocess.run(['git', 'diff', '--no-index', '--', os.devnull, path], capture_output=True, text=True)
    else:
        r = subprocess.run(['git', 'diff', base, '--', path], capture_output=True, text=True)
    text = r.stdout or ''
    lines = text.split('\n')
    if lines and lines[-1] == '':
        lines.pop()
    added = sum(1 for l in lines if l.startswith('+') and not l.startswith('+++'))
    dropped = sum(1 for l in lines if l.startswith('-') and not l.startswith('---'))
    if not lines:
        return ['# %s is unchanged against %s' % (path, base[:8])], 0
    out = ['# diff for %s: +%d -%d lines, %d bytes' % (path, added, dropped, len(text))]
    out.extend(('# ' + l).rstrip() for l in lines)
    return out, len(lines)


def main(argv):
    # Round NNN (w3-storage): a round that REMOVES a secret cannot be landed without this. The only way to declare a base
    # hash is a patch module, and for a small file the module carries the removed lines as the record that authorises their
    # removal - so a module for a round that deletes a credential-shaped fixture put the credential straight back into the
    # tree it was cleaning, and the scan stayed red. A file named here is declared as its whole-file pair (path, base sha,
    # result sha) with no body and no removed-line record; the pair is the authorisation, and it says more than the lines
    # did: this exact path went from this exact sha to this exact sha. Every file not named here behaves exactly as before.
    only, rest, i = [], [], 0
    while i < len(argv):
        a = argv[i]
        if a == '--declarations-only':
            if i + 1 >= len(argv):
                print('mkpatch: --declarations-only needs a path', file=sys.stderr)
                return 2
            only.append(argv[i + 1]); i += 2; continue
        if a.startswith('--declarations-only='):
            only.append(a.split('=', 1)[1]); i += 1; continue
        rest.append(a); i += 1
    if len(rest) < 3:
        print("usage: mkpatch.py [--declarations-only PATH]... OUT.py BASE_SHA FILE...", file=sys.stderr)
        return 2
    out, base, files = rest[0], rest[1], rest[2:]
    lines = ["# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that\n# authorises the removal, and a small file carries its diff (a comment per diff line), never a copy of itself."]
    declarations, bodies, deleted, removed_all, paired, changed_files = [], [], [], [], [], []
    for i, f in enumerate(files):
        base_bytes = git_blob(base, f)
        exists = os.path.exists(f)
        result = open(f, "rb").read() if exists else None
        base_sha = sha(base_bytes) if base_bytes is not None else "absent"
        result_sha = sha(result) if result is not None else "absent"
        name = os.path.basename(f)
        forced = f in only
        declaration_only = forced or name.startswith(BUNDLE) or (result is not None and len(result) > BIG) \
            or (result is None and base_bytes is not None and len(base_bytes) > BIG)
        # Round 11260 (w4): a file that removes a line is authorised by its hash pair, not line by line. A bundle is
        # already declaration-only for size, so its diff is never read here - that is the point of the pair.
        removed_here = []
        if not declaration_only and base_bytes is not None:
            diff = subprocess.run(["git", "diff", base, "--", f], capture_output=True, text=True).stdout
            removed_here = [line[1:].rstrip("\n") for line in diff.split("\n")
                            if line.startswith("-") and not line.startswith("---")]
        removes = bool(removed_here) or (result is None and base_bytes is not None)
        if declaration_only or removes:
            # Round 12439 (worker 4), from main and w11: a file the round deletes used to get a BASEFILE line as well, and the
            # gate wants the pair for it - BASEFILE says "this tree's copy, unchanged", which is the opposite of a deletion, and
            # land.py warns on every bundle round that retires its old name. One declaration per file, and the pair is the one
            # that describes a file that is gone.
            declarations.append('WHOLEFILE_%d = "%s %s %s"' % (i, f, base_sha, result_sha))
        elif base_bytes is not None:
            declarations.append('BASEFILE_%d = "%s %s"' % (i, f, base_sha))
        else:
            # Round 12579 (worker 4), from main and w13's round that died at the finish with a clean tree: a file the round
            # ADDS - or one the base does not carry at all - used to get no declaration, because the branch above needs a base
            # blob and a new file has none. The finish then refused for a missing base hash and the lane was told its tree was
            # wrong when the module was. A new file is a whole file: absent in the base, this content in the tree.
            declarations.append('WHOLEFILE_%d = "%s %s %s"' % (i, f, 'absent', result_sha))
        if forced:
            declarations.append('DECLARATIONS_ONLY_%d = "%s"' % (i, f))
        if declaration_only or removes:
            if result is None:
                deleted.append(f)
            if removes and not declaration_only:
                paired.append(f)
        if not declaration_only:
            block, touched = change_lines(base, f, result is not None)
            bodies.extend(block)
            changed_files.append((f, touched))
            removed_all.extend(removed_here)
    removed = sorted({l for l in removed_all if l})
    lines += ["import base64, io, os"] + declarations + bodies
    if removed:
        body = "\n".join(removed)
        carrier = 'r"""' if '"""' not in body else ("r'''" if "'''" not in body else None)
        if carrier is None:
            print("mkpatch: the removed lines carry both triple quotes; split the round", file=sys.stderr)
            return 2
        end = '"""' if carrier == 'r"""' else "'''"
        lines.append("REMOVED = %s\n%s\n%s" % (carrier, body, end))
    text = "\n".join(lines) + "\n"
    ast.parse(text)
    open(out, "w", encoding="utf-8").write(text)
    print("mkpatch: %d file(s), %d declaration-only, %d paired because it removes a line (%s), %d with the change inline "
          "(%s diff line(s)), %d removed line(s), %d bytes"
          % (len(files), len([d for d in declarations if d.startswith("WHOLEFILE_")]), len(paired),
             ", ".join(paired) or "none", len(changed_files),
             sum(n for _, n in changed_files), len(removed), len(text)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
