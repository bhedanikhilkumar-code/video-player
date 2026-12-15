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

The gate already authorises a file by that pair when both hashes hold, which is a stronger claim than a line audit. Small
files keep the inline body and the removed-line record, because the gate checks a small file's removed lines one by one
and that is where an unauthored deletion is caught.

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
    if len(argv) < 3:
        print("usage: mkpatch.py OUT.py BASE_SHA FILE...", file=sys.stderr)
        return 2
    out, base, files = argv[0], argv[1], argv[2:]
    lines = ["# Written by scripts/mkpatch.py - declarations for land.py, no file bodies for bundles."]
    declarations, bodies, deleted, removed_all = [], [], [], []
    for i, f in enumerate(files):
        base_bytes = git_blob(base, f)
        exists = os.path.exists(f)
        result = open(f, "rb").read() if exists else None
        base_sha = sha(base_bytes) if base_bytes is not None else "absent"
        result_sha = sha(result) if result is not None else "absent"
        if base_bytes is not None:
            declarations.append('BASEFILE_%d = "%s %s"' % (i, f, base_sha))
        name = os.path.basename(f)
        declaration_only = name.startswith(BUNDLE) or (result is not None and len(result) > BIG) \
            or (result is None and base_bytes is not None and len(base_bytes) > BIG)
        if declaration_only:
            declarations.append('WHOLEFILE_%d = "%s %s %s"' % (i, f, base_sha, result_sha))
            if result is None:
                deleted.append(f)
        else:
            if result is not None:
                import base64
                bodies.append("F%d = base64.b64decode(r'''%s''').decode('utf-8')" % (i, base64.b64encode(result).decode("ascii")))
                bodies.append("os.makedirs(os.path.dirname(%r) or '.', exist_ok=True)" % f)
                bodies.append("io.open(%r, 'w', encoding='utf-8', newline='\\n').write(F%d)" % (f, i))
            else:
                bodies.append("if os.path.exists(%r): os.remove(%r)" % (f, f))
            if base_bytes is not None:
                diff = subprocess.run(["git", "diff", base, "--", f], capture_output=True, text=True).stdout
                for line in diff.split("\n"):
                    if line.startswith("-") and not line.startswith("---"):
                        removed_all.append(line[1:].rstrip("\n"))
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
    print("mkpatch: %d file(s), %d declaration-only, %d with a body, %d removed line(s), %d bytes"
          % (len(files), len([d for d in declarations if d.startswith("WHOLEFILE_")]),
             len([b for b in bodies if b.startswith("F")]), len(removed), len(text)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
