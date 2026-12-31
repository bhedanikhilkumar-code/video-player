#!/usr/bin/env python3
"""Round 16418 (w2, kit): the-reset-sentence-no-control-uses-is-gone."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16418'
G = 'tests/round16418-the-reset-sentence-no-control-uses-is-gone.test.cjs'
PREP = 'scripts/prep-module-16418.py'
MARK = 'Reset all settings to their defaults'
HUNKS = [('dead reset sentence 1', '   "Reset all settings to their defaults? This covers volume, speed, loop, theme, language, queue modes, the sleep timer and downloader choices. Your queue, favourites, playlists, history and stats are kept.": ["सभी सेटिंग डिफ़ॉल्ट पर रीसेट करें? इसमें वॉल्यूम, गति, लूप, थीम, भाषा, कतार मोड, स्लीप टाइमर और डाउनलोडर विकल्प शामिल हैं. आपकी कतार, पसंदीदा, प्लेलिस्ट, इतिहास और आंकड़े बने रहते हैं.", "બધી સેટિંગ ડિફોલ્ટ પર રીસેટ કરો? આમાં વોલ્યુમ, ગતિ, લૂપ, થીમ, ભાષા, કતાર મોડ, સ્લીપ ટાઇમર અને ડાઉનલોડર પસંદગી સામેલ છે. તમારી કતાર, પસંદગી, પ્લેલિસ્ટ, ઇતિહાસ અને આંકડા જળવાઈ રહે છે."],\n', ''), ('dead reset sentence 2', '   "Reset all settings to their defaults? This covers volume, speed, loop, theme, language, queue modes, the sleep timer, saver choices, downloader choices, list sort orders, fade, focus and mini player choices. Your queue, favourites, playlists, history and stats are kept, and so are the things you made and earned: your saved looks, picture presets, the names you gave videos, your badges and your best streaks.": ["सभी सेटिंग डिफ़ॉल्ट पर रीसेट करें? इसमें वॉल्यूम, गति, लूप, थीम, भाषा, कतार मोड, स्लीप टाइमर, सेवर विकल्प, डाउनलोडर विकल्प, लिस्ट सॉर्ट क्रम, फ़ेड, फ़ोकस और मिनी प्लेयर विकल्प शामिल हैं. आपकी कतार, पसंदीदा, प्लेलिस्ट, इतिहास और आंकड़े बने रहते हैं, और आपकी बनाई और कमाई चीज़ें भी: आपके सेव किए लुक, तस्वीर प्रीसेट, वीडियो को दिए आपके नाम, आपके बैज और आपकी सर्वश्रेष्ठ स्ट्रीक.", "બધી સેટિંગ ડિફોલ્ટ પર રીસેટ કરો? આમાં વોલ્યુમ, ગતિ, લૂપ, થીમ, ભાષા, કતાર મોડ, સ્લીપ ટાઇમર, સેવર પસંદગી, ડાઉનલોડર પસંદગી, યાદી સૉર્ટ ક્રમ, ફેડ, ફોકસ અને મિની પ્લેયર પસંદગી સામેલ છે. તમારી કતાર, પસંદગી, પ્લેલિસ્ટ, ઇતિહાસ અને આંકડા જળવાઈ રહે છે, અને તમે જાતે બનાવેલી અને કમાયેલી વસ્તુઓ પણ: તમારા સેવ કરેલા લુક, ચિત્ર પ્રીસેટ, વિડિયોને આપેલાં તમારાં નામ, તમારા બૅજ અને તમારી શ્રેષ્ઠ સ્ટ્રીક."],\n', '')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgMTY0MTggKHcyKTogdHdvIHNlbnRlbmNlcyBwcm9taXNlZCBhIHNldHRpbmdzIHJlc2V0IHRoYXQgbm8gY29udHJv
bCBvbiB0aGUgcGFnZSBjYW4gbWFrZS4KLy8gTWVhc3VyZWQgb24gdGhlIGJhc2U6IHdpdGggdGhlIHNldHRpbmdzIHNlY3Rpb24g
ZXhwYW5kZWQgYW5kIGV2ZXJ5IGRldGFpbHMgb3BlbmVkLCB0aGUgcGFnZSBoYXMgbm8gZ2xvYmFsIHNldHRpbmdzLXJlc2V0Ci8v
IGNvbnRyb2wgLSB0aGUgb25seSByZXNldCBjb250cm9scyBhcmUgdGhlIHBlci1zZWN0aW9uIG9uZXMgKHN3UmVzZXQ0MTcsIHRt
UmVzZXQ0MTgsIGl2UmVzZXQ0MTksIHN1YlJlc2V0MzE0IGFuZCB0aGVpcgovLyBuZWlnaGJvdXJzKSAtIGFuZCBubyBidXR0b24s
IGxpbmsgb3Igcm9sZT1idXR0b24gaGFzIGEgdGV4dCBvciBhcmlhLWxhYmVsIG1hdGNoaW5nIC9yZXNldCBhbGx8ZGVmYXVsdHN8
YWxsIHNldHRpbmdzLy4KLy8gVGhlIHR3byBjb25maXJtIHNlbnRlbmNlcyB0aGF0IGRlc2NyaWJlIHRoYXQgcmVzZXQgc2l0IGlu
IHRoZSBtZXNzYWdlIHRhYmxlIHdpdGggbm8gY2FsbGVyLiBEZWFkIHRleHQgdGhhdCBwcm9taXNlcyBhCi8vIGZlYXR1cmUgaXMg
c3RpbGwgYSBwcm9taXNlOiB0aGlzIGd1YXJkIGhvbGRzIHRoZSBhcHAgdG8gbm90IGNhcnJ5aW5nIHRoZW0sIGFuZCB0byB0aGUg
dGFibGUgc3RpbGwgY2FycnlpbmcgdGhlIHN0cmluZ3MKLy8gdGhhdCBhcmUgbGl2ZSBiZXNpZGUgdGhlbS4KY29uc3QgYXNzZXJ0
ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBwYXRo
ID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgREVB
RCA9ICdSZXNldCBhbGwgc2V0dGluZ3MgdG8gdGhlaXIgZGVmYXVsdHMnOwpjb25zdCBidW5kbGVzID0gZnMucmVhZGRpclN5bmMo
cm9vdCkuZmlsdGVyKChmKSA9PiAvXmFwcC1bMC05XStcLlswLTlhLWZdezEwfVwuanMkLy50ZXN0KGYpKTsKYXNzZXJ0Lm9rKGJ1
bmRsZXMubGVuZ3RoID49IDEsICd0aGUgcGFnZSBzaGlwcyBhdCBsZWFzdCBvbmUgYnVuZGxlLCB0aGUgdHJlZSBjYXJyaWVzICcg
KyBidW5kbGVzLmxlbmd0aCk7CmZvciAoY29uc3QgZiBvZiBidW5kbGVzKSB7CiAgY29uc3QgdGV4dCA9IGZzLnJlYWRGaWxlU3lu
YyhwYXRoLmpvaW4ocm9vdCwgZiksICd1dGY4Jyk7CiAgYXNzZXJ0LmVxdWFsKHRleHQuaW5kZXhPZihERUFEKSwgLTEsICdubyBi
dW5kbGUgY2FycmllcyB0aGUgcmVzZXQgc2VudGVuY2Ugbm8gY29udHJvbCB1c2VzOiAnICsgZiArICcgc3RpbGwgZG9lcycpOwp9
CmNvbnN0IGFwcDEgPSBidW5kbGVzLmZpbHRlcigoZikgPT4gZi5pbmRleE9mKCdhcHAtMS4nKSA9PT0gMCk7CmFzc2VydC5lcXVh
bChhcHAxLmxlbmd0aCwgMSwgJ3RoZSB0cmVlIGNhcnJpZXMgZXhhY3RseSBvbmUgYXBwLTEgYnVuZGxlLCBpdCBjYXJyaWVzICcg
KyBhcHAxLmxlbmd0aCk7CmNvbnN0IG9uZSA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4ocm9vdCwgYXBwMVswXSksICd1dGY4
Jyk7CmFzc2VydC5vayhvbmUuaW5kZXhPZignUmVtb3ZlIG9sZGVyIHRoYW46JykgPj0gMCwgJ3RoZSBtZXNzYWdlIHRhYmxlIGlz
IHN0aWxsIHRoZXJlIC0gIlJlbW92ZSBvbGRlciB0aGFuOiIgaXMgYSBsaXZlIHN0cmluZyBpbiBpdCcpOwphc3NlcnQub2sob25l
LmluZGV4T2YoJ0NsZWFyIHRoaXMgZGF5JykgPj0gMCwgJ2FuZCBzbyBpcyAiQ2xlYXIgdGhpcyBkYXkiJyk7CmNvbnNvbGUubG9n
KCdQQVNTIHRoZSB0d28gc2V0dGluZ3MtcmVzZXQgc2VudGVuY2VzIG5vIGNvbnRyb2wgdXNlcyBhcmUgZ29uZSBmcm9tIGV2ZXJ5
IGJ1bmRsZSwgYW5kIHRoZSBsaXZlIHN0cmluZ3MgYmVzaWRlIHRoZW0gYXJlIHN0aWxsIHRoZXJlJyk7Cg==
"""


def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8', newline='') as fh:
        return fh.read()


def write(p, t):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
onbase = run(['git', 'ls-tree', base, '--name-only']).split()
strays = [f for f in onbase if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1]
if strays:
    sys.exit('prep: the base carries app-1 bundle(s) the page does not name: ' + ', '.join(strays))

for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1 and f not in onbase:
        os.remove(os.path.join(ROOT, f))
        print('prep: swept a leftover bundle ' + f)
write('index.html', run(['git', 'show', base + ':index.html']))
write('scripts/bundles.manifest', run(['git', 'show', base + ':scripts/bundles.manifest']))

if 'Reset all settings to their defaults' not in run(['git', 'show', base + ':' + base1]):
    cur = base1
    print('prep: the tree already carries the change')
else:
    s = run(['git', 'show', base + ':' + base1])
    for what, anchor, repl in HUNKS:
        if s.count(anchor) != 1:
            sys.exit('prep: the %s anchor appears %d times' % (what, s.count(anchor)))
        s = s.replace(anchor, repl.replace('ROUNDNNN', N), 1)
    raw = s.encode('utf-8')
    new_name = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    with open(os.path.join(ROOT, new_name), 'wb') as fh:
        fh.write(raw)
    if new_name != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    write('index.html', read('index.html').replace(base1, new_name))
    man = read('scripts/bundles.manifest')
    write('scripts/bundles.manifest', man.replace('%s %s' % (base1, base1.split('.')[1]), '%s %s' % (new_name, new_name.split('.')[1])))
    subprocess.run(['node', '--check', os.path.join(ROOT, new_name)], cwd=ROOT, check=True)
    cur = A1.search(read('index.html')).group(0)
    print('prep: the-reset-sentence-no-control-uses-is-gone (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

# the prep is run from outside the tree, so it writes itself in for the commit
try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = ['index.html', 'package.json', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
