#!/usr/bin/env python3
"""Round 14747 (w12): three guards read a fixture from w6's home and are dead on every other box - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14747'
B64 = Path('/downloads/claim-dead3/fixture.b64.txt').read_text().strip()

# 1. the fixture: a 6 s 320x240 file with a picture and a tone, written beside the others as base64
FIX = root / 'tests/fixtures/video-320x240.b64.js'
FIX.write_text(
    "// Round %s (w12): a 6 s 320x240 file with a picture and a tone, for the guards that read one out of w6's home.\n"
    "// Generated with ffmpeg: testsrc=size=320x240:rate=15 + sine=440, libx264 crf 40, aac 24k, faststart.\n"
    "module.exports = '%s';\n" % (N, B64), encoding='utf-8')
print('prep: the 320x240 fixture is written')

# 2. local-fixture.cjs writes it to /tmp with the others
LF = root / 'tests/local-fixture.cjs'
s = LF.read_text(encoding='utf-8')
if 'clip-320x240.mp4' not in s:
    anchor = """const CLIPS = {
  '/tmp/clip.webm': require('./fixtures/clip-webm.b64.js'),"""
    new = """// Round %s (w12): three guards picked their file out of '../w6-files/', a directory beside w6's clone and in no repo -
// so on every other box they died with ENOENT before their first assertion. The 320x240 file they need is here now.
const CLIPS = {
  '/tmp/clip-320x240.mp4': require('./fixtures/video-320x240.b64.js'),
  '/tmp/clip.webm': require('./fixtures/clip-webm.b64.js'),""" % N
    if anchor not in s:
        raise SystemExit('prep: the CLIPS table moved')
    s = s.replace(anchor, new, 1)
    LF.write_text(s, encoding='utf-8')
    print('prep: local-fixture writes the 320x240 file')

# 3. the three guards take the file from the shared fixture instead of w6's home
GUARDS = [
    'tests/round-clipnote-the-clip-says-the-size-it-will-really-be.browser.cjs',
    'tests/round-fsdead-full-screen-puts-the-picture-on-screen.browser.cjs',
    'tests/round-sharelink-a-file-has-no-link-to-share.browser.cjs',
]
for rel in GUARDS:
    p = root / rel
    t = p.read_text(encoding='utf-8')
    if 'clip-320x240.mp4' in t:
        print('prep: %s already uses the fixture' % rel)
        continue
    pat = re.compile(r"await p\.setInputFiles\('#lpFile', path\.resolve\(root, '\.\.', 'w6-files', '[^']+'\)\);")
    if not pat.search(t):
        raise SystemExit('prep: %s no longer reads w6-files the way this prep expects' % rel)
    t = pat.sub("require('./local-fixture.cjs')();\n    await p.setInputFiles('#lpFile', '/tmp/clip-320x240.mp4');", t, count=1)
    p.write_text(t, encoding='utf-8')
    print('prep: %s takes the fixture' % rel)

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['tests/fixtures/video-320x240.b64.js', 'tests/local-fixture.cjs'] + GUARDS + ['scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
