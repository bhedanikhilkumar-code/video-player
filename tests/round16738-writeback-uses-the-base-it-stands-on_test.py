"""Round 16738 (w4): the tooling write-back writes the version of the base the tree is standing on.

A tooling round publishes nothing, so after its prep the base's version is written back into package.json. Every caller passed
args.base - the base the landing STARTED on - and by the time this runs the tree has been moved to the tip the lock holds. So
the write-back wrote the version it had read before the move, the commit carried it, and the landing aborted with "the prepared
tree has 1 changed path(s) this landing does not carry: package.json". It cost three attempts twice on the night of 31
December, and it is why six of w19's landings merged carrying another lane's version.

The version that matters is the one on the commit the tree is standing on now - a prep applies its changes without committing,
so HEAD is still the base the landing will commit on.

Two cases, on a repository of this guard's own:
  A  the tree was moved and the caller still passes the old base: the version written is the NEW base's, not the old one
  B  HEAD and the caller agree: the same version is written, and nothing changes
"""
import importlib.util, io, os, subprocess, sys, tempfile, contextlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

fails = []


def want(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond:
        fails.append(msg)


def sh(cwd, *args):
    return subprocess.run(['git'] + list(args), cwd=cwd, capture_output=True, text=True)


def repo(version):
    d = tempfile.mkdtemp(prefix='wb-')
    sh(d, 'init', '-q', '.')
    sh(d, 'config', 'user.email', 'g@e.invalid')
    sh(d, 'config', 'user.name', 'g')
    io.open(os.path.join(d, 'package.json'), 'w', encoding='utf-8').write(
        '{\n  "name": "vp",\n  "version": "%s"\n}\n' % version)
    sh(d, 'add', '-A')
    sh(d, 'commit', '-qm', 'base %s' % version)
    return d, sh(d, 'rev-parse', 'HEAD').stdout.strip()


land._TOOLING = True

# A: the old base is passed, the tree stands on a newer one
d, old_base = repo('489.4.0')
# the tip moves the way a fleet moves it: another lane lands and package.json carries a newer version
io.open(os.path.join(d, 'package.json'), 'w', encoding='utf-8').write(
    '{\n  "name": "vp",\n  "version": "511.1.0"\n}\n')
sh(d, 'add', '-A')
sh(d, 'commit', '-qm', 'another lane landed')
new_base = sh(d, 'rev-parse', 'HEAD').stdout.strip()
io.open(os.path.join(d, 'package.json'), 'w', encoding='utf-8').write(
    '{\n  "name": "vp",\n  "version": "403.6.0"\n}\n')   # what a prep wrote
out = io.StringIO()
with contextlib.redirect_stdout(out):
    got = land.tooling_keeps_the_base_version(d, old_base)
carried = io.open(os.path.join(d, 'package.json'), encoding='utf-8').read()
want(got == '511.1.0', 'A: the version written is the one on the commit the tree stands on (' + str(got) + ')')
want('511.1.0' in carried and '403.6.0' not in carried and '489.4.0' not in carried,
     'A: and the prep\'s number is gone from package.json: ' + carried.replace('\n', ' ')[:90])
want(new_base != old_base, 'A: the probe moved the tip, so the two bases really differ')

# B: HEAD and the caller agree - the same version, and the file is left alone
d2, only = repo('236.5.0')
io.open(os.path.join(d2, 'package.json'), 'w', encoding='utf-8').write(
    '{\n  "name": "vp",\n  "version": "236.6.0"\n}\n')
out2 = io.StringIO()
with contextlib.redirect_stdout(out2):
    got2 = land.tooling_keeps_the_base_version(d2, only)
carried2 = io.open(os.path.join(d2, 'package.json'), encoding='utf-8').read()
want(got2 == '236.5.0', 'B: the base version is written back (' + str(got2) + ')')
want('236.5.0' in carried2 and '236.6.0' not in carried2, 'B: the prep\'s number is gone: ' + carried2.replace('\n', ' ')[:90])

print('PASS the tooling write-back writes the version of the base the tree is standing on')
sys.exit(1 if fails else 0)
