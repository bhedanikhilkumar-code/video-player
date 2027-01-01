"""Round <N> (w14): a second copy under the same name is a usable copy, not a broken row.

Round 16756 stored the different file under the same key plus "#2", but it read the timestamp from `f.modified`, which a
File does not have - the meta it wrote carried modified null, so the id was ["name",size,null]#2, validBundleMeta437
refused it, and the shelf showed the second copy as "Saved copy is missing or incomplete" while the count line said
"1 broken copy needs saving again" for a file that was stored whole. The save path itself reads f.lastModified; the
second-copy path now reads the same field.
"""
import hashlib, io, os, re, sys

ALREADY = 'sameKeyModifiedTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')

A_BASE = "var d437=await db(),base437=JSON.stringify([f437.name,f437.size,f437.modified]),taken437=[];"
N_BASE = ("/* Round {N} (w14): a File carries lastModified, not modified - reading the wrong field wrote a null timestamp, "
          "so the second copy's id failed validBundleMeta437 and the shelf called a stored file broken. */\n"
          "      var lm437=f437.lastModified||0;\n"
          "      var d437=await db(),base437=JSON.stringify([f437.name,f437.size,lm437]),taken437=[];").replace('{N}', NUM)

A_META = "t437.objectStore('meta').put({id:id437,name:f437.name,size:f437.size,type:f437.type,modified:f437.modified,added:Date.now()});"
N_META = "t437.objectStore('meta').put({id:id437,name:f437.name,size:f437.size,type:f437.type,modified:lm437,added:Date.now()}); /* sameKeyModifiedTODAY */"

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
    for a, n in ((A_BASE, N_BASE), (A_META, N_META)):
        if s.count(a) != 1: raise SystemExit('round %s: anchor %r appears %d times' % (NUM, a[:60], s.count(a)))
        s = s.replace(a, n, 1)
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
