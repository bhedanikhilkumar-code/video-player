#!/usr/bin/env python3
"""The ZIP and the npm tarball carry the same files, and every one of them is on the allowlist.

    python3 scripts/check-release-assets.py --built dist/video-player --zip dist/video-player-X.zip --tarball dist/pkg-X.tgz

Round 14028 (w22), measured on v75.4 before it was written: the two archives did agree - 26 files, identical sha256 for every
one of them - but nothing in the release path checked it. scripts/check-packed-parity.sh compares the tarball against the
built directory; the ZIP was never compared to anything, and no check asked whether a file in either archive is one the
package is allowed to ship. A file that reached dist/ by accident would have been published twice without a sentence.

The allowlist is package.json's "files", which is the field npm itself reads, plus the two files npm always includes whatever
that field says: package.json and README.md. A path in either archive that no pattern covers is refused by name.
"""
import argparse
import fnmatch
import hashlib
import json
import os
import re
import sys
import tarfile
import zipfile


def sha(data):
    return hashlib.sha256(data).hexdigest()


def zip_files(path, prefix):
    out = {}
    with zipfile.ZipFile(path) as z:
        for name in z.namelist():
            if name.endswith('/'):
                continue
            rel = name[len(prefix):] if name.startswith(prefix) else name
            out[rel] = sha(z.read(name))
    return out


def tar_files(path, prefix):
    out = {}
    with tarfile.open(path, 'r:gz') as t:
        for member in t.getmembers():
            if not member.isfile():
                continue
            rel = member.name[len(prefix):] if member.name.startswith(prefix) else member.name
            out[rel] = sha(t.extractfile(member).read())
    return out


def built_files(root):
    out = {}
    for dirpath, _, names in os.walk(root):
        for name in names:
            full = os.path.join(dirpath, name)
            with open(full, 'rb') as fh:
                out[os.path.relpath(full, root)] = sha(fh.read())
    return out


def allowed(rel, patterns):
    return any(fnmatch.fnmatch(rel, p) or (p.endswith('/') and rel.startswith(p)) for p in patterns)


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument('--built', required=True)
    ap.add_argument('--zip', required=True)
    ap.add_argument('--tarball', required=True)
    ap.add_argument('--package', default='package.json')
    args = ap.parse_args(argv)
    with open(args.package, encoding='utf-8') as fh:
        declared = list(json.load(fh).get('files') or [])
    # npm includes these two whatever "files" says, so they are allowed by the registry's own rule rather than by the field.
    patterns = declared + ['package.json', 'README.md']
    problems = []
    built = built_files(args.built)
    zip_map = zip_files(args.zip, 'video-player/')
    tar_map = tar_files(args.tarball, 'package/')
    for label, archive in (('ZIP', zip_map), ('npm tarball', tar_map)):
        for rel in sorted(set(archive) - set(built)):
            problems.append('%s carries %s, which is not in %s' % (label, rel, args.built))
        for rel in sorted(set(built) - set(archive)):
            problems.append('%s is missing %s' % (label, rel))
        for rel in sorted(set(archive) & set(built)):
            if archive[rel] != built[rel]:
                problems.append('%s carries %s with different bytes than %s' % (label, rel, args.built))
        for rel in sorted(archive):
            if not allowed(rel, patterns):
                problems.append('%s carries %s, which no pattern in %s "files" covers' % (label, rel, args.package))
    for rel in sorted(set(zip_map) | set(tar_map)):
        if rel in zip_map and rel in tar_map and zip_map[rel] != tar_map[rel]:
            problems.append('the ZIP and the npm tarball carry %s with different bytes' % rel)
    # A pattern that matches nothing is a claim about a file the package does not have - _redirects sat in this list while the
    # repository carried only _headers, and nothing noticed because a check only ever asked what was present, never what the
    # allowlist promised.
    present = set(zip_map) | set(tar_map)
    for pattern in declared:
        if not any(fnmatch.fnmatch(rel, pattern) or (pattern.endswith('/') and rel.startswith(pattern)) for rel in present):
            problems.append('package.json "files" names %s, which neither archive carries' % pattern)
    html = os.path.join(args.built, 'index.html')
    if os.path.exists(html):
        with open(html, encoding='utf-8') as fh:
            page = fh.read()
        for src in sorted(set(re.findall(r'<script\b[^>]*\bsrc\s*=\s*["\']([^"\']+)["\']', page))):
            rel = src.lstrip('./')
            if rel.startswith(('app-', 'lang-')) and (rel not in zip_map or rel not in tar_map):
                problems.append('index.html asks for %s and one of the archives does not carry it' % rel)
    if problems:
        print('Not shipping these assets:', file=sys.stderr)
        for p in problems:
            print('  ' + p, file=sys.stderr)
        return 1
    print('the ZIP and the npm tarball carry the same %d files, all of them allowlisted, and the page asks for none that '
          'are missing' % len(zip_map))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
