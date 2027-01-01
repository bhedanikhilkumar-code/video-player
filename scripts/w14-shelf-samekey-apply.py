"""Round <N> (w14): a different file under the same name is saved, not called "already saved".

Measured on the shelf (round 16593's tip): a 2 MB video saved, then a DIFFERENT 2 MB file with the same name, size and
lastModified - the status said "Already saved: 1" and the store still held the first file's bytes. The duplicate key
(name|size|lastModified) is content-blind, so the second file's bytes never reached IndexedDB.

The key match is the rare path: only there the stored blob and the new file are hashed and compared. Same bytes answer
"Already saved"; different bytes are stored under the same key plus "#2" (the first free number), so both files exist.
"""
import hashlib, io, os, re, sys

ALREADY = 'sameKeyDigestTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')

A_DECL = "var m=tx.objectStore('meta'),r=m.getAll(),result='failed',id=JSON.stringify([f.name,f.size,f.lastModified]);"
N_DECL = "var m=tx.objectStore('meta'),r=m.getAll(),result='failed',id=JSON.stringify([f.name,f.size,f.lastModified]),sameCheck437=null;"

A_SAME = "if(stored.result instanceof Blob&&stored.result.size===f.size&&existing.size===f.size){result='same';return;}"
N_SAME = ("/* Round {N} (w14): the key match is where two different files can look like one - a size match is not a content "
          "match. The stored blob and the new file are hashed after this transaction, and different bytes are stored "
          "under the same key plus '#2'. */ "
          "if(stored.result instanceof Blob&&stored.result.size===f.size&&existing.size===f.size){sameCheck437=stored.result;result='check';return;}").replace('{N}', NUM)

A_DONE = "tx.oncomplete=function(){resolve(result);};"
N_DONE = ("tx.oncomplete=function(){if(result!=='check'||!sameCheck437){resolve(result);return;}"
          "finishSame437(sameCheck437,f).then(resolve,function(eSame437){storeFailed16444();reject(eSame437);});};")

A_SAVE = 'async function save(f){'
N_SAVE = ('async function finishSame437(blob437,f437){ /* sameKeyDigestTODAY */\n'
          "      var a437=await digestBundle437(blob437),b437=await digestBundle437(f437);\n"
          "      if(a437===b437)return 'same';\n"
          "      var d437=await db(),base437=JSON.stringify([f437.name,f437.size,f437.modified]),taken437=[];\n"
          "      await new Promise(function(res437,rej437){var t437=d437.transaction('meta','readonly'),k437=t437.objectStore('meta').getAllKeys();"
          "k437.onsuccess=function(){taken437=k437.result||[];};t437.oncomplete=function(){res437();};t437.onerror=t437.onabort=function(){rej437(t437.error||Error('read'));};});\n"
          "      var n437=2,id437=base437+'#'+n437;while(taken437.indexOf(id437)>=0){n437++;id437=base437+'#'+n437;}\n"
          "      await new Promise(function(res437,rej437){var t437=d437.transaction(['meta','files'],'readwrite');"
          "t437.objectStore('meta').put({id:id437,name:f437.name,size:f437.size,type:f437.type,modified:f437.modified,added:Date.now()});"
          "t437.objectStore('files').put(f437,id437);t437.oncomplete=function(){res437();};"
          "t437.onerror=t437.onabort=function(){storeFailed16444();rej437(t437.error||Error('write'));};});\n"
          "      return 'saved';\n"
          "    }\n"
          '    async function save(f){')

A_VALID = "&&r.id===JSON.stringify([r.name,r.size,r.modified]);}"
N_VALID = ("&&(function(){var base=JSON.stringify([r.name,r.size,r.modified]);"
           "return r.id===base||(r.id.length>base.length&&r.id.slice(0,base.length)===base&&/^#[0-9]+$/.test(r.id.slice(base.length)));})();}")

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
    for a, n in ((A_DECL, N_DECL), (A_SAME, N_SAME), (A_DONE, N_DONE), (A_SAVE, N_SAVE), (A_VALID, N_VALID)):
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
