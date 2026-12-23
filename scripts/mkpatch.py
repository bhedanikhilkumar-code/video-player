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

Small files keep the inline body as well as the pair, and the removed-line record, so the module still shows what it took
out. The pair is only worth writing on the base the gate reads: land.py refuses a module whose declared base hash is not the
base it was given, and the gate falls back to the line check when the base hash is stale.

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
    lines = ["# Written by scripts/mkpatch.py - declarations for land.py; a file that removes a line carries the hash pair that authorises the removal."]
    declarations, bodies, deleted, removed_all, paired = [], [], [], [], []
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
            if result is not None:
                import base64
                bodies.append("F%d = base64.b64decode(r'''%s''').decode('utf-8')" % (i, base64.b64encode(result).decode("ascii")))
                bodies.append("os.makedirs(os.path.dirname(%r) or '.', exist_ok=True)" % f)
                bodies.append("io.open(%r, 'w', encoding='utf-8', newline='\\n').write(F%d)" % (f, i))
            else:
                bodies.append("if os.path.exists(%r): os.remove(%r)" % (f, f))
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
    print("mkpatch: %d file(s), %d declaration-only, %d paired because it removes a line (%s), %d with a body, "
          "%d removed line(s), %d bytes"
          % (len(files), len([d for d in declarations if d.startswith("WHOLEFILE_")]), len(paired),
             ", ".join(paired) or "none", len([b for b in bodies if b.startswith("F")]), len(removed), len(text)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
