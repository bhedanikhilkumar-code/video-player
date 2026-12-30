#!/usr/bin/env python3
"""Round 16733 (w2): the reset confirm speaks the app language."""
import hashlib, io, json, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = '16733'
G = 'tests/round16733-the-reset-confirm-speaks-the-app-language.browser.cjs'
PREP = 'scripts/prep-module-16733.py'
ANCHOR = '"Reset the look to default?'
KEY = 'Reset all settings to their defaults? This covers volume, speed, loop, theme, language, queue modes, the sleep timer, saver choices, downloader choices, list sort orders, fade, focus and mini player choices. Your queue, favourites, playlists, history and stats are kept, and so are the things you made and earned: your saved looks, picture presets, the names you gave videos, your badges and your best streaks.'
HI = 'सभी सेटिंग्स डिफ़ॉल्ट पर रीसेट करें? इसमें वॉल्यूम, गति, लूप, थीम, भाषा, कतार मोड, स्लीप टाइमर, सेवर के विकल्प, डाउनलोडर के विकल्प, सूची के क्रम, फ़ेड, फ़ोकस और मिनी प्लेयर के विकल्प शामिल हैं। आपकी कतार, पसंदीदा, प्लेलिस्ट, इतिहास और आँकड़े बने रहते हैं, और जो आपने बनाया और कमाया वह भी: आपके सेव किए लुक, तस्वीर प्रीसेट, वीडियो को दिए आपके नाम, आपके बैज और आपकी सर्वश्रेष्ठ स्ट्रीक।'
GU = 'બધી સેટિંગ્સ ડિફોલ્ટ પર રીસેટ કરો? આમાં વોલ્યુમ, ગતિ, લૂપ, થીમ, ભાષા, કતાર મોડ, સ્લીપ ટાઇમર, સેવરની પસંદગીઓ, ડાઉનલોડરની પસંદગીઓ, યાદીનો ક્રમ, ફેડ, ફોકસ અને મિની પ્લેયરની પસંદગીઓ આવે છે. તમારી કતાર, મનપસંદ, પ્લેલિસ્ટ, ઇતિહાસ અને આંકડા રહે છે, અને તમે બનાવ્યું અને કમાયું તે પણ: તમારા સાચવેલા લુક, ચિત્ર પ્રીસેટ, વિડિયોને આપેલાં તમારાં નામ, તમારા બૅજ અને તમારી શ્રેષ્ઠ સ્ટ્રીક.'

def run(a):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=True).stdout

base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':index.html']))
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':scripts/bundles.manifest']))
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a leftover bundle ' + f)

s = run(['git', 'show', base + ':' + base1])
if 'Round ' + N in s:
    cur = base1
    print('prep: the tree already carries the change')
else:
    if KEY in s:
        sys.exit('prep: the table already carries this sentence')
    lines = s.split('\n')
    idx = [i for i, l in enumerate(lines) if ANCHOR in l]
    if len(idx) != 1:
        sys.exit('prep: the anchor line appears %d times' % len(idx))
    i = idx[0]
    entry = '    ' + json.dumps(KEY, ensure_ascii=False) + ': [' + json.dumps(HI, ensure_ascii=False) + ', ' + json.dumps(GU, ensure_ascii=False) + '],'
    lines.insert(i + 1, entry)
    lines.insert(i + 1, '    /* Round ' + N + ' (w2): the Reset to default confirm is one long sentence that goes through T(),')
    lines.insert(i + 2, '       and the table had no entry for it, so it answered in English over Gujarati buttons. */')
    s = '\n'.join(lines)
    raw = s.encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    html = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read().replace(base1, new)
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(html)
    man = io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), encoding='utf-8').read()
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man.replace(base1, new))
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = re.search(r'app-1\.[0-9a-f]{10}\.js', io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()).group(0)
    print('prep: reset-confirm-speaks-the-app-language (%s -> %s)' % (base1, cur))

_g = io.open('/tmp/guard16733.cjs', encoding='utf-8').read()
io.open(os.path.join(ROOT, G), 'w', encoding='utf-8', newline=chr(10)).write(_g)
try:
    _self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as e:
    print('prep: could not write itself into the tree: ' + str(e))

FILES = ['index.html', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
