#!/usr/bin/env python3
"""Round 17035 (w29): the queue's screen-reader line answers in the language the page is in.

Prep for a product round: the download card's sr-only queue line was composed once, in the language the card was built
in, so a language switch left it reading "Downloading <name>" in English while the rest of the card answered in Hindi
and Gujarati. The fix keeps the sentence as the key it came from and says it again on a switch.

Run as: python3 scripts/prep-17035.py /tmp/vbr4
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


SRC = '/workspace/w29/kits10450'
GUARD = 'tests/round10450-the-page-translates-while-the-queue-runs.browser.cjs'
PREP, PATCH, APPLY = 'scripts/prep-17035.py', 'patch-module-17035.py', '.w29-apply-qsr.py'

subprocess.run(['chmod', '-R', 'u+w', 'tests/fixtures'], cwd=cwd)
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)

# keep-base-bundle only sweeps app-1; every bundle the base's index.html does not name has to go, or the relink refuses.
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
for f in glob.glob(os.path.join(cwd, 'app-*.js')):
    if '"%s"' % os.path.basename(f) not in html:
        os.remove(f)

old_bundle = os.path.basename(sorted(glob.glob(os.path.join(cwd, 'app-2.*.js')))[0])

shutil.copyfile(os.path.join(SRC, 'w29-guard-10450.cjs'), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)

shutil.copyfile(os.path.join(SRC, 'apply-qsr.py'), os.path.join(cwd, APPLY))
subprocess.run(['python3', APPLY, cwd], cwd=cwd, check=True)

data = open(os.path.join(cwd, old_bundle), 'rb').read()
new_bundle = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
os.rename(os.path.join(cwd, old_bundle), os.path.join(cwd, new_bundle))

html = html.replace(old_bundle, new_bundle)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)

man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

base = run(['git', 'rev-parse', 'HEAD'])
files = [new_bundle, 'index.html', 'scripts/bundles.manifest', GUARD, APPLY, PREP]
# the bundle this round deletes is declared too, so the gate has the hash pair that authorises its removal
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'package.json', PATCH, base] + files + [old_bundle],
               cwd=cwd, check=True)
subprocess.run(['rm', '-rf', 'tests/fixtures/__pycache__'], cwd=cwd)
subprocess.run(['chmod', 'a-w', 'tests/fixtures'], cwd=cwd)

print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + old_bundle)
print('patch ' + PATCH)
