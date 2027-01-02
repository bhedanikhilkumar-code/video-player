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

Round 13923 (w22): a body is a copy of a file the module has already named by hash, and on 2026-12-24 those copies were 92.6%
of a 1,034.5 MB tree - 919 modules, 958.6 MB, a mean of 1,463 KB over the last twenty. index.html is 1.21 MB, so nearly every
app round wrote a ~1.9 MB module to say what one line became. A file of HUNKS_FROM bytes or more is therefore written as the
diff instead of the file:

    HUNKS_n = "<path> <hunk count> <diff bytes>"
    HUNK_n  = the output of `git diff BASE -- PATH`, in a raw triple-quoted string

which is the same claim in the space the change takes, applies back onto the base blob with git apply, and keeps every removed
line in the module where the gate's fallback line audit and a reviewer both read it. A file under HUNKS_FROM keeps its body:
the pair authorises it either way, and a small body is cheaper than a diff and its header.

The module never writes a file itself: land.py applies it to the worktree, which already carries the change.
"""
import ast
import hashlib
import os
import subprocess
import sys

LEDGER = 'rounds/NUMBERS.md'
BUNDLE = "app-"          # app-1.<sha1-10>.js and friends
BIG = 2 * 1024 * 1024    # anything this large is declaration-only too, bundle name or not
HUNKS_FROM = 4 * 1024     # from this size up a file is written as its diff when the diff is smaller than the file


def git_blob(base, path):
    r = subprocess.run(["git", "cat-file", "blob", base + ":" + path], capture_output=True)
    return r.stdout if r.returncode == 0 else None


def sha(b):
    return hashlib.sha256(b).hexdigest()


def carrier_for(text):
    """The triple-quote pair that holds this text in a raw string, or (None, None) when it carries both.

    A diff quotes the file it came from, and a file may hold either triple quote. This is the rule REMOVED has always used:
    take the carrier the text does not contain, and refuse rather than write a module python cannot parse.
    """
    if chr(34) * 3 not in text:
        return 'r' + chr(34) * 3, chr(34) * 3
    if chr(39) * 3 not in text:
        return "r" + chr(39) * 3, chr(39) * 3
    return None, None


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
    declarations, bodies, deleted, removed_all, paired, hunks = [], [], [], [], [], []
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
        diff = ""
        # Round 16339 (w13), from main and w24 reading this file: a big file is declaration-only, and that skipped the diff - so a line index.html
        # dropped was in no REMOVED block, and every bundle round that retired a name was refused by the audit. The diff is read for every file that
        # has a base and is not a bundle; a bundle is a whole-file replacement whose name is its hash.
        if base_bytes is not None and not name.startswith(BUNDLE):
            diff = subprocess.run(["git", "diff", base, "--", f], capture_output=True, text=True).stdout
            removed_here = [line[1:].rstrip("\n") for line in diff.split("\n")
                            if line.startswith("-") and not line.startswith("---")]
        removes = bool(removed_here) or (result is None and base_bytes is not None)
        # Round (lane w11): a file that is carried as its diff must be declared ONCE. It used to get WHOLEFILE_n as
        # well, because a file that removes a line takes the pair branch below, and the hunk branch then added HUNKS_n
        # for the same path - two declarations, one path. The lander turns each declaration into an addition, so the
        # commit carried every such file twice: a 1.4 MB index.html went out as 3.7 MB of base64 in a 4.9 MB body, and
        # createCommitOnBranch dropped it without an error line. The removal is authorised by the diff the hunk carries,
        # which holds the removed lines the audit reads.
        hunk_plan = False
        if (not declaration_only) and result is not None and base_bytes is not None \
                and len(result) >= HUNKS_FROM and diff.strip():
            _carrier, _end = carrier_for(diff)
            if _carrier is not None and len(diff.encode("utf-8")) < len(result):
                hunk_plan = True
        if hunk_plan:
            # A file carried as its diff still declares the base hash it was cut from - that is what stops a stale copy
            # landing unnoticed - but never the whole-file body, which would carry it a second time.
            declarations.append('BASEFILE_%d = "%s %s"' % (i, f, base_sha))
        elif declaration_only or removes:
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
            # Round 13923 (w22): a file of HUNKS_FROM bytes or more is declared by its diff instead of by a copy of itself.
            # The pair above already authorises it, and the diff is what a reviewer needs and what the gate's fallback line
            # audit reads; the copy was 92.6% of a 1,034.5 MB tree. A diff that is not smaller than the file - a rewrite - and
            # a text that carries both triple quotes keep today's body, because a body is still the honest record there.
            hunked = False
            if hunk_plan and result is not None and base_bytes is not None and len(result) >= HUNKS_FROM and diff.strip():
                carrier, end = carrier_for(diff)
                if carrier is not None and len(diff.encode("utf-8")) < len(result):
                    declarations.append('HUNKS_%d = "%s %d %d"' % (
                        i, f, len([l for l in diff.split("\n") if l.startswith("@@")]), len(diff.encode("utf-8"))))
                    hunks.append("HUNK_%d = %s\n%s\n%s" % (i, carrier, diff.rstrip("\n"), end))
                    hunked = True
            if result is not None:
                if not hunked:
                    import base64
                    bodies.append("F%d = base64.b64decode(r'''%s''').decode('utf-8')" % (i, base64.b64encode(result).decode("ascii")))
                    bodies.append("os.makedirs(os.path.dirname(%r) or '.', exist_ok=True)" % f)
                    bodies.append("io.open(%r, 'w', encoding='utf-8', newline='\\n').write(F%d)" % (f, i))
            else:
                bodies.append("if os.path.exists(%r): os.remove(%r)" % (f, f))
            removed_all.extend(removed_here)
        elif removed_here:
            # Round 16339 (w13), from main and w24 reading this file: a declaration-only file never recorded its dropped lines, because this
            # extend sat inside the not-declaration-only branch - so the line index.html dropped was in no REMOVED block and every bundle round
            # that retired a name was refused by the audit.
            removed_all.extend(removed_here)
    removed = sorted({l for l in removed_all if l})
    # Round 13947 (w4), from w14 and w21: every round writes a row in the ledger, and the landing refuses a module that does not
    # declare the ledger's base hash - so a lane had to add BASEFILE_99 by hand, or know about --declarations-only. Neither is a
    # decision a round should have to make. LEDGER_DECLARED_BY_MKPATCH
    if LEDGER not in files and os.path.exists(LEDGER):
        _base_bytes = git_blob(base, LEDGER)
        _result = open(LEDGER, 'rb').read()
        if _base_bytes is not None:
            declarations.append('BASEFILE_%d = "%s %s"' % (len(files), LEDGER, sha(_base_bytes)))
        else:
            declarations.append('WHOLEFILE_%d = "%s absent %s"' % (len(files), LEDGER, sha(_result)))
    lines += ["import base64, io, os"] + declarations + hunks + bodies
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
    print("mkpatch: %d file(s), %d declaration-only, %d paired because it removes a line (%s), %d as a diff, %d with a body, "
          "%d removed line(s), %d bytes"
          % (len(files), len([d for d in declarations if d.startswith("WHOLEFILE_")]), len(paired),
             ", ".join(paired) or "none", len(hunks), len([b for b in bodies if b.startswith("F")]), len(removed), len(text)))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
