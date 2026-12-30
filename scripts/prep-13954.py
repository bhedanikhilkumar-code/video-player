#!/usr/bin/env python3
"""Round 13954 (downloader): apply this round onto whatever tree it is given, and print the landing plan.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree (index.html and
HEAD:index.html), never carried in from an older base - a copied bundle silently drops the rows another lane added to the same
file, which is the trap this lane paid for today.

    python3 scripts/prep-13954.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')

MERGE_FORMATS = '''# Round 13954 (downloader): the containers a merge may target. A site that offers a video stream and an audio stream separately
# leaves yt-dlp to put them in one file, and it was always mp4 - so a webm-only stream was pushed through a container it does not
# belong in, with no way to ask for anything else.
MERGE_FORMATS = ("mp4", "webm", "mkv")
'''

ROWS = [
    ("Container:", "कंटेनर:", "કન્ટેનર:"),
    ("Container", "कंटेनर", "કન્ટેનર"),
    ("Container of the saved file", "सहेजी गई फ़ाइल का कंटेनर", "સાચવેલી ફાઇલનું કન્ટેનર"),
    ("Container set to {f}.", "कंटेनर {f} सेट हो गया।", "કન્ટેનર {f} સેટ થયું."),
    ("MP4 plays everywhere - WebM and MKV suit a webm-only site",
     "MP4 हर जगह चलता है - WebM और MKV उस साइट के लिए जो सिर्फ़ webm देती है",
     "MP4 દરેક જગ્યાએ ચાલે છે - WebM અને MKV એ સાઇટ માટે જે ફક્ત webm આપે છે"),
    ("The file came as {f} - this site serves it ready-made, so the container was not changed.",
     "फ़ाइल {f} के रूप में आई - यह साइट इसे तैयार देती है, इसलिए कंटेनर नहीं बदला।",
     "ફાઇલ {f} તરીકે આવી - આ સાઇટ એ તૈયાર આપે છે, એટલે કન્ટેનર બદલાયું નહીં."),
]


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d - the tree has moved under this prep' % (label, text.count(old)))
    return text.replace(old, new)


def named(prefix):
    """The bundle index.html names for this prefix, in the tree and in HEAD."""
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the server: the merge container, the check at the door, and the container in the status answer
srv = read('server/app.py')
if 'MERGE_FORMATS' not in srv:
    srv = once(srv, 'MAX_CAPTIONS = 5', MERGE_FORMATS + 'MAX_CAPTIONS = 5', 'server/app.py: the table')
    srv = once(srv, '    o["merge_output_format"] = "mp4"',
               '''    # Round 13954 (downloader): the container the streams are merged into, from the request. mp4 stays the default so every
    # older app asks exactly as it did.
    merge = p.get("merge")
    if merge is not None and merge not in MERGE_FORMATS:
        raise Bad("bad_merge", "Invalid container.")
    o["merge_output_format"] = merge or "mp4"''', 'server/app.py: the option')
    srv = once(srv, '''    if subs:
        t["captions"] = sorted((i.get("requested_subtitles") or {}).keys())''',
               '''    if subs:
        t["captions"] = sorted((i.get("requested_subtitles") or {}).keys())
    # Round 13954 (downloader): the container the file actually came back as. A merge only happens when the site hands over
    # separate streams; a site that serves one ready-made file ignores the request, and the panel needs to know that rather than
    # tell a person their webm request was honoured.
    t["container"] = f.rsplit(".", 1)[-1].lower()''', 'server/app.py: the answer')
    srv = once(srv, '"name", "used", "captions")}', '"name", "used", "captions", "container")}', 'server/app.py: the status keys')
    srv = once(srv, "        if b.get('subs') is not None: caption_langs(b['subs'], b.get('kind', 'video'))",
               """        if b.get('subs') is not None: caption_langs(b['subs'], b.get('kind', 'video'))
        if b.get('merge') is not None and b['merge'] not in MERGE_FORMATS: raise Bad('bad_merge', 'Invalid container.')""",
               'server/app.py: the door')
    write('server/app.py', srv)
    print('prep: server/app.py takes the merge container')
else:
    print('prep: server/app.py already takes the merge container')

# 2. the card, in whichever bundle index.html names now
b2, base_b2 = named('2')
card = read(b2)
if 'dlMerge' not in card:
    card = once(card, '''function render() {
    // Round 13189 (downloader): the formats the server reported travel with this answer, so the row is taught its list here -''',
                '''// Round 13954 (downloader): the container a merged download comes out in. A site that offers the video and the audio
// separately leaves yt-dlp to put them in one file, and the server always chose mp4 - so a webm-only stream was pushed through
// a container it does not belong in, with nothing on the page to ask for anything else. The choice is remembered on the device
// like the other download settings, and the done answer says which container the file really came back as, because a site that
// serves one ready-made file ignores the request.
var MERGE_LABEL = { mp4: "MP4", webm: "WebM", mkv: "MKV" };
var dlMerge = "mp4";
try { var m0_13954 = localStorage.getItem("vp-dl-merge"); if (m0_13954 && MERGE_LABEL[m0_13954]) dlMerge = m0_13954; } catch (e) {}
function mergePaint() {
  var c = $("dlMergeChips13954");
  if (!c) return;
  var lab = $("dlMergeLab13954"); if (lab) lab.textContent = T("Container:");
  var hint = $("dlMergeHint13954");
  if (hint) hint.textContent = T("MP4 plays everywhere - WebM and MKV suit a webm-only site");
  ["mp4", "webm", "mkv"].forEach(function (k) {
    var b = c.querySelector('[data-merge="' + k + '"]');
    if (!b) {
      b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.merge = k;
      b.addEventListener("click", function () {
        dlMerge = k;
        try { localStorage.setItem("vp-dl-merge", k); } catch (e) {}
        mergePaint();
        toast(T("Container set to {f}.").replace("{f}", MERGE_LABEL[k]));
      });
      c.appendChild(b);
    }
    b.textContent = MERGE_LABEL[k];
    b.setAttribute("aria-pressed", k === dlMerge ? "true" : "false");
    b.classList.toggle("active", k === dlMerge);
    b.setAttribute("aria-label", T("Container") + " " + MERGE_LABEL[k]);
  });
}
function mergeRow13954() {
  if ($("dlMergeRow13954")) { mergePaint(); return; }
  var host = $("dlFmtRow") || ($("dlFmt") && $("dlFmt").closest ? $("dlFmt").closest(".row") : null) || $("dlFmt");
  if (!host || !host.parentNode) return;
  var row = document.createElement("div");
  row.id = "dlMergeRow13954"; row.className = "row"; row.setAttribute("role", "group");
  row.setAttribute("aria-label", T("Container of the saved file"));
  var lab = document.createElement("span"); lab.className = "label"; lab.id = "dlMergeLab13954"; row.appendChild(lab);
  var chips = document.createElement("span"); chips.className = "chips"; chips.id = "dlMergeChips13954"; row.appendChild(chips);
  var hint = document.createElement("span"); hint.className = "hint"; hint.id = "dlMergeHint13954"; row.appendChild(hint);
  host.parentNode.insertBefore(row, host.nextSibling);
  mergePaint();
}
function mergeWish13954(body) {
  if (dlMerge && dlMerge !== "mp4") body.merge = dlMerge;
}

function render() {
    // Round 13189 (downloader): the formats the server reported travel with this answer, so the row is taught its list here -''',
                'the card: the container control')
    card = once(card, '''    // Round 13943 (downloader): the caption row is painted from the same answer, after the links it belongs with.
    capPaint(subs);''',
                '''    // Round 13943 (downloader): the caption row is painted from the same answer, after the links it belongs with.
    capPaint(subs);
    // Round 13954 (downloader): the container choice belongs to the format row, and the card is only in the document once.
    mergeRow13954();''', 'the card: painting')
    if card.count('    if (kind === "video") capWish13943(body);') != 2:
        raise SystemExit('prep: expected the caption wish on both download paths')
    card = card.replace('    if (kind === "video") capWish13943(body);',
                        '    if (kind === "video") { capWish13943(body); mergeWish13954(body); }')
    card = once(card, '        if (Array.isArray(s.captions) && s.captions.length === 0) {',
                '''        // Round 13954 (downloader): a merge only happens when the site hands over separate streams. A site that serves one
        // ready-made file ignores the container asked for, and the file's own extension is what says so.
        if (body.merge && s.container && String(s.container).toLowerCase() !== body.merge) {
          toast(T("The file came as {f} - this site serves it ready-made, so the container was not changed.")
            .replace("{f}", String(s.container).toUpperCase()));
        }
        if (Array.isArray(s.captions) && s.captions.length === 0) {''', 'the card: the honest container line')
    write(b2, card)
    print('prep: %s takes the container choice' % b2)
else:
    print('prep: %s already takes the container choice' % b2)

# 3. the translations, in the bundle that holds the table
b1, base_b1 = named('1')
t1 = read(b1)
missing = [r for r in ROWS if 'TR_MSG["%s"]' % r[0] not in t1]
if missing:
    anchor = '  TR_MSG["Captions:"]'
    if anchor not in t1:
        raise SystemExit('prep: no TR_MSG row to anchor the new translations on')
    end = t1.index('\n', t1.index(anchor))
    block = ('\n  /* Round 13954 (downloader): the container a merged download comes out in, in the three languages the app speaks. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % r for r in missing))
    t1 = t1[:end] + block + t1[end:]
    write(b1, t1)
    print('prep: %d translation row(s) added to %s' % (len(missing), b1))
else:
    print('prep: the translations are already there')

# 4. the store registry
html = read('index.html')
i, j = html.index('var KEYS = ['), html.index(']', html.index('var KEYS = ['))
seg = html[i:j]
if 'vp-dl-merge' not in seg:
    seg2 = seg.replace('"vp-dl-caps"', '"vp-dl-caps", "vp-dl-merge"', 1) if 'vp-dl-caps' in seg else seg + ', "vp-dl-merge"'
    write('index.html', html[:i] + seg2 + html[j:])
    print('prep: vp-dl-merge joins the Reset-to-default list')
else:
    print('prep: vp-dl-merge is already in the Reset-to-default list')

# 5. the lane note, the index row it raises, and the version
note = read('docs/lane-notes/downloader.md')
if '## Round 13954 (downloader lane)' not in note:
    section = '''
## Round 13954 (downloader lane): the container a merge lands in, chosen on the card

Measured before the change: `merge_output_format` was the literal string "mp4" in `do_download`, so a site that offers a webm
video stream and a webm audio stream had them pushed into an mp4, and nothing on the page could ask for anything else. A merge
only happens when the site hands over separate streams, which is exactly the case where the container matters.

The server takes `merge` now: one of mp4, webm, mkv, checked at the door with the other request checks (`bad_merge`) and again in
the download, and mp4 stays the default so an older app asks exactly as it did. What the file actually came back as is reported
too - `container` in the status answer is the extension of the file that was saved - because a site that serves one ready-made
file ignores the request, and a panel that implied otherwise would be wrong about the file in the person's hands.

The card gains a Container row next to the format: MP4 (the default), WebM and MKV, remembered on the device (`vp-dl-merge`, in
index.html's Reset-to-default list) like the other download settings. It sends `merge` only for a video download and only when
the pick is not the default, so the request an untouched card sends is byte for byte what it always was; and when the done answer
names a container other than the one asked for, a toast says the file came as that instead.

The guard is `tests/round13954-the-container-choice-reaches-the-request.browser.cjs`, driven from the card with a stubbed API:
the row is there with the three containers and starts on MP4, an untouched container sends no `merge` field at all, and the
container picked is `aria-pressed` and is the one in the request body (`webm`, with mp4 no longer pressed). On the base it fails
at the first check (0 !== 1); on this tree it passes in 12.0 s.

**A bundle round must never carry a whole `app-*.js` from an older base into a newer one.** Two lanes edit the same bundle, so a
copied file silently drops the other lane's rows - this round's first attempt did exactly that, and the TR_MSG coverage rule
caught four keys from the shared-playlist round going missing. Re-apply the edits with a patch script onto the new base's bundle
and relink (`scripts/prep-13954.py` is written that way: it derives both bundle names from `index.html` and `HEAD:index.html`).
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

pkg = json.loads(read('package.json'))
base_pkg = json.loads(subprocess.run(['git', 'show', 'HEAD:package.json'], cwd=ROOT, capture_output=True, text=True).stdout)
parts = base_pkg['version'].split('.')


def step(v):
    major, minor = int(v.split('.')[0]), int(v.split('.')[1]) + 1
    if minor > 9:
        major, minor = major + 1, 0
    return '%d.%d.0' % (major, minor)


want = step(base_pkg['version'])
if pkg['version'] != want:
    text = read('package.json').replace('"version": "%s"' % pkg['version'], '"version": "%s"' % want, 1)
    write('package.json', text)
    print('prep: package.json %s -> %s' % (pkg['version'], want))
else:
    print('prep: package.json is already %s' % want)

# 6. relink whatever changed, and check the tree. A bundle whose name already carries its own content is left alone: vp-relink
# refuses a file index.html does not point at, so a second application of this prep must not fail on work it already did.
def carries_its_content(name):
    with open(os.path.join(ROOT, name), 'rb') as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10] == name.split('.')[-2]


for prefix in ('1', '2'):
    tree_name, head_name = named(prefix)
    if carries_its_content(tree_name):
        continue
    subprocess.run(['node', 'scripts/vp-relink.cjs', tree_name], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs'], cwd=ROOT, check=True)

# 7. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-13954.py', 'server/app.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round13954-the-container-choice-reaches-the-request.browser.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-13954.py'
# A retired bundle has to be in the list too: mkpatch writes the "base sha, absent" pair for it, and without that pair the gate
# audits every removed line of a 12 MB bundle one grep at a time instead of authorising the removal by hash.
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
