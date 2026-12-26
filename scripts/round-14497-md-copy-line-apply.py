#!/usr/bin/env python3
"""Round 14497 (w29): the Markdown copy chip writes its own copy line."""
import hashlib, io, os, re

OLD_OK = '''function ok() { toast(T("Markdown link copied")); }'''
NEW_OK = '''function ok() { toast(T("Markdown link copied")); shareMsg.textContent = T("Copied. A Markdown link: the title and the moment it is at."); }'''

OLD_TR = '"QR code for this video at ": ["\u0907\u0938 \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u093e QR \u0915\u094b\u0921, \u0938\u092e\u092f ", "\u0a86 \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb\u0aa8\u0acb QR \u0a95\u0acb\u0aa1, \u0ab8\u0aae\u0aaf "],'
NEW_TR = OLD_TR + '''
    "Copied. A Markdown link: the title and the moment it is at.": ["\u0915\u0949\u092a\u0940 \u0939\u094b \u0917\u092f\u093e. \u092e\u093e\u0930\u094d\u0915\u0921\u093e\u0909\u0928 \u0932\u093f\u0902\u0915: \u0935\u0940\u0921\u093f\u092f\u094b \u0915\u093e \u0928\u093e\u092e \u0914\u0930 \u0935\u0939\u0940 \u0938\u092e\u092f.", "\u0a95\u0ac9\u0aaa\u0ac0 \u0aa5\u0aaf\u0ac1\u0a82. \u0aae\u0abe\u0ab0\u0acd\u0a95\u0aa1\u0abe\u0a89\u0aa8 \u0ab2\u0abf\u0a82\u0a95: \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb\u0aa8\u0ac1\u0a82 \u0aa8\u0abe\u0aae \u0a85\u0aa8\u0ac7 \u0a8f \u0a9c \u0ab8\u0aae\u0aaf."],'''

EDITS = [[OLD_OK, NEW_OK], [OLD_TR, NEW_TR]]

def patch_bundles():
    final = {}
    for a, b in EDITS:
        done = False
        for f in sorted([p for p in os.listdir('.') if re.match(r'app-\d+\.[0-9a-f]+\.js$', p)]):
            s = open(f, 'rb').read().decode('utf-8')
            if s.count(a) != 1:
                continue
            s = s.replace(a, b)
            nb = s.encode('utf-8')
            name = f.split('.')[0] + '.' + hashlib.sha1(nb).hexdigest()[:10] + '.js'
            open(name, 'wb').write(nb)
            if name != f:
                os.remove(f)
            final[f] = name
            done = True
            break
        if not done:
            raise SystemExit('round 14497: no bundle carries the anchor %r' % (a[:60],))
    html = io.open('index.html', encoding='utf-8').read()
    for old, new in final.items():
        if old in html:
            html = html.replace('src="%s"' % old, 'src="%s"' % new)
    io.open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    man = [l for l in io.open('scripts/bundles.manifest', encoding='utf-8').read().splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        if parts and not os.path.exists(parts[0]):
            prefix = parts[0].split('.')[0]
            here = [p for p in os.listdir('.') if re.match(re.escape(prefix) + r'\.[0-9a-f]+\.js$', p)]
            if len(here) == 1:
                out.append('%s %s' % (here[0], here[0].split('.')[1])); continue
        out.append(line)
    io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write('\n'.join(out) + '\n')
    return final

if __name__ == '__main__':
    print('round 14497: patched %s' % ', '.join(sorted(patch_bundles().values())))
