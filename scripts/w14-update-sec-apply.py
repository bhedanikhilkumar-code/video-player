"""Round <N> (w14): the update check names a page that cannot check, not a page that lacks https.

Measured on an http://localhost page (isSecureContext true, serviceWorker in navigator, no registration):
pressing "Check for updates" answered "Update check needs a secure (https) page." - a reason that is false
on that page, because the browser would allow the check there. The honest sentence for it already exists:
"Could not check - this page has no saved copy to update yet."
"""
import hashlib, io, os, re, sys

ALREADY = 'updateSecureCtxTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-update-check-names-a-page-that-cannot-check.browser.cjs' % NUM

A_ONE = 'if (!("serviceWorker" in navigator) || location.protocol !== "https:") {'
N_ONE = ('/* Round {N} (w14): the sentence named https, and an http://localhost page is a secure context that allows the '
         'check - measured there: pressing "Check for updates" answered "Update check needs a secure (https) page." on a '
         'page whose isSecureContext is true. The question the sentence asks is whether this page is a secure context, '
         'and the honest sentence for a page with no saved copy already exists. */\n      '
         'if (!("serviceWorker" in navigator) || !window.isSecureContext) { /* updateSecureCtxTODAY */').replace('{N}', NUM)


def read(p): return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d: os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


html_now = read('index.html')
named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
if not named: raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
old = named.group(1)
if not os.path.exists(old): raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
s = read(old)
if ALREADY in s:
    print('round %s: %s already carries this round - nothing to do' % (NUM, old))
else:
    if s.count(A_ONE) != 1: raise SystemExit('round %s: the anchor appears %d times' % (NUM, s.count(A_ONE)))
    s = s.replace(A_ONE, N_ONE, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="%s"' % old, 'src="%s"' % name))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    print('round %s: %s -> %s' % (NUM, old, name))
