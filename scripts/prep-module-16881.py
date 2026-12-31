#!/usr/bin/env python3
"""Round 16881 (w2): the three controls that kept a live look when disabled."""
import io, os, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16881'
T = 'index.html'
PREP = 'scripts/prep-module-16881.py'
BLOCK = '''<style id="r%s-disabled-look">
/* Round %s (w2): three controls the script disables went on looking live - the gallery review's Next button and the two
   workspace pickers kept opacity 1 and a pointer cursor, so a person pressed a control that could not answer. Every other
   disabled control in the page changes its look; these three are the ones the guard found. */
#galReviewNext494:disabled, #wsByteLanePick622:disabled, #wsQuantilePick623:disabled {
  opacity: .5;
  cursor: not-allowed;
}
</style>
</head>''' % (N, N)
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
s = run(['git', 'show', base + ':' + T])
if 'r%s-disabled-look' % N in s:
    print('prep: the tree already carries the change')
else:
    if s.count('</head>') != 1:
        raise SystemExit('prep: the page has %d </head>' % s.count('</head>'))
    s = s.replace('</head>', BLOCK, 1)
    with io.open(os.path.join(ROOT, T), 'w', encoding='utf-8', newline='') as fh:
        fh.write(s)
    print('prep: three disabled controls get the disabled look')
try:
    _self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as e:
    print('prep: could not write itself into the tree: ' + str(e))
FILES = [T, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)
