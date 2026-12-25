#!/usr/bin/env python3
"""Round 13964 (downloader): a video download can be converted, and the card can ask for it.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree (index.html and
HEAD:index.html), never carried in from an older base - a copied bundle silently drops the rows another lane added to the same
file.

    python3 scripts/prep-13964.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '13964'

VIDEO_TABLE = '''# Round 13964 (downloader): the video formats this server can make. Audio could be converted five ways and video zero: a person
# who wanted a smaller mp4, a webm, or a container that takes any codec had no way to ask, and the file came back in whatever
# container the site chose. Each entry is (extension, ffmpeg arguments, the encoders it needs); "mkv" copies the streams, so it
# needs no encoder at all and never loses quality.
VIDEO_TARGETS = {
    "mp4": ("mp4", ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-b:a", "128k"],
            ("libx264", "aac")),
    "mp4-small": ("mp4", ["-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-vf", "scale=-2:min(720\\\\,ih)",
                          "-c:a", "aac", "-b:a", "96k"], ("libx264", "aac")),
    "webm": ("webm", ["-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-c:a", "libopus", "-b:a", "96k"],
             ("libvpx-vp9", "libopus")),
    "mkv": ("mkv", ["-c", "copy"], ()),
}
_VIDEO = None


def video_targets():
    """The video formats this server can actually make, read from its own ffmpeg.

    Round 13964 (downloader): the same rule as audio_codecs - a panel that offers a format the free server cannot encode is worse
    than one that offers fewer, because the person picks it and the download fails at the last step. Measured once per process
    and reported by /health, and the same table decides whether a request is allowed."""
    global _VIDEO
    if _VIDEO is None:
        try:
            out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True, timeout=15).stdout
            have = {line.split()[1] for line in out.splitlines() if len(line.split()) > 1}
            _VIDEO = [name for name, (_ext, _args, need) in VIDEO_TARGETS.items() if all(n in have for n in need)]
        except Exception:
            _VIDEO = ["mkv"]
    return _VIDEO


'''

CARD = '''  // Round 13964 (downloader): the video format a download is converted to. Audio could be converted five ways and video zero,
  // so a person who wanted a smaller mp4, a webm, or a container that takes any codec had no way to ask. The row is filled from
  // the targets the server reports with the formats it already sends, so a format this server cannot make is never offered;
  // "Keep as is" is the default and sends nothing, which is exactly what an older app asks.
  var VFORMAT_LABEL = { mp4: "MP4", "mp4-small": "MP4 (smaller)", webm: "WebM", mkv: "MKV" };
  var dlVformat = "";
  try { var v0_13964 = localStorage.getItem("vp-dl-vformat"); if (v0_13964 && VFORMAT_LABEL[v0_13964]) dlVformat = v0_13964; } catch (e) {}
  var vformatList = [];
  function vformatPaint() {
    var c = $("dlVformatChips13964"), row = $("dlVformatRow13964");
    if (!c || !row) return;
    var lab = $("dlVformatLab13964"); if (lab) lab.textContent = T("Video format:");
    var hint = $("dlVformatHint13964");
    if (hint) hint.textContent = T("Converted on the server - it takes longer than the plain download");
    row.setAttribute("aria-label", T("Video format of the saved file"));
    var want = [""].concat(vformatList);
    if (!c.children.length) want.forEach(function (k) {
      var b = document.createElement("button"); b.className = "chip"; b.type = "button"; b.dataset.vformat = k;
      b.addEventListener("click", function () {
        dlVformat = k;
        try { localStorage.setItem("vp-dl-vformat", k); } catch (e) {}
        vformatPaint();
        toast(k ? T("Video format set to {f}.").replace("{f}", VFORMAT_LABEL[k]) : T("The file will be kept as the site made it."));
      });
      c.appendChild(b);
    });
    Array.prototype.forEach.call(c.children, function (b) {
      var k = b.dataset.vformat;
      b.textContent = k ? VFORMAT_LABEL[k] : T("Keep as is");
      b.setAttribute("aria-pressed", k === dlVformat ? "true" : "false");
      b.classList.toggle("active", k === dlVformat);
      b.setAttribute("aria-label", k ? T("Video format") + " " + VFORMAT_LABEL[k] : T("Keep as is"));
    });
    row.hidden = vformatList.length === 0;
    if (vformatList.length === 0) dlVformat = "";
  }
  function vformatRow13964() {
    if ($("dlVformatRow13964")) { vformatPaint(); return; }
    var host = $("dlMergeRow13954") || $("dlFmtRow") || $("dlFmt");
    if (!host || !host.parentNode) return;
    var row = document.createElement("div");
    row.id = "dlVformatRow13964"; row.className = "row"; row.setAttribute("role", "group"); row.hidden = true;
    var lab = document.createElement("span"); lab.className = "label"; lab.id = "dlVformatLab13964"; row.appendChild(lab);
    var chips = document.createElement("span"); chips.className = "chips"; chips.id = "dlVformatChips13964"; row.appendChild(chips);
    var hint = document.createElement("span"); hint.className = "hint"; hint.id = "dlVformatHint13964"; row.appendChild(hint);
    host.parentNode.insertBefore(row, host.nextSibling);
    vformatPaint();
  }
  function vformatLearn13964(a) {
    if (!Array.isArray(a)) return;
    var known = a.filter(function (k) { return VFORMAT_LABEL[k]; });
    if (known.length === vformatList.length && known.every(function (k, i) { return k === vformatList[i]; })) return;
    vformatList = known;
    if (vformatList.indexOf(dlVformat) < 0) dlVformat = "";
    var c = $("dlVformatChips13964"); if (c) c.innerHTML = "";
    vformatPaint();
  }
  function vformatWish13964(body) {
    if (!dlVformat || vformatList.indexOf(dlVformat) < 0) return;
    body.vformat = dlVformat;
  }

'''

ROWS = [
    ("Video format:", "वीडियो फ़ॉर्मैट:", "વીડિયો ફૉર્મેટ:"),
    ("Video format", "वीडियो फ़ॉर्मैट", "વીડિયો ફૉર્મેટ"),
    ("Video format of the saved file", "सहेजी गई फ़ाइल का वीडियो फ़ॉर्मैट", "સાચવેલી ફાઇલનું વીડિયો ફૉર્મેટ"),
    ("Keep as is", "जैसा है वैसा रखें", "જેમ છે તેમ રાખો"),
    ("Video format set to {f}.", "वीडियो फ़ॉर्मैट {f} सेट हो गया।", "વીડિયો ફૉર્મેટ {f} સેટ થયું."),
    ("The file will be kept as the site made it.", "फ़ाइल वैसी ही रहेगी जैसी साइट ने बनाई।", "ફાઇલ એવી જ રહેશે જેવી સાઇટે બનાવી."),
    ("Converted on the server - it takes longer than the plain download",
     "सर्वर पर बदला जाता है - सादे डाउनलोड से ज़्यादा समय लगता है",
     "સર્વર પર બદલાય છે - સાદા ડાઉનલોડ કરતાં વધુ સમય લાગે છે"),
    ("MP4 (smaller)", "MP4 (छोटा)", "MP4 (નાનું)"),
]


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


def named(prefix):
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the server
srv = read('server/app.py')
if 'VIDEO_TARGETS' not in srv:
    srv = once(srv, 'MAX_CAPTIONS = 5', VIDEO_TABLE + 'MAX_CAPTIONS = 5', 'server: the table')
    srv = once(srv, '    subs = caption_langs(p["subs"], kind) if p.get("subs") is not None else []',
               '''    subs = caption_langs(p["subs"], kind) if p.get("subs") is not None else []
    # Round 13964 (downloader): the video format is checked here, with the other request checks, so a target this server cannot
    # make is refused before a work directory exists or a byte is downloaded.
    vformat = p.get("vformat")
    if vformat is not None:
        if vformat not in VIDEO_TARGETS: raise Bad("bad_vformat", "Invalid video format.")
        if vformat not in video_targets(): raise Bad("vformat_unavailable", "This server cannot make that video format.")
        if kind not in ("video", "muted"): raise Bad("bad_vformat", "A video format needs a video download.")''',
               'server: the request check')
    srv = once(srv, '''    t["container"] = f.rsplit(".", 1)[-1].lower()''',
               '''    # Round 13964 (downloader): the video format, applied to the file that came back. It runs after the trim so a clip is not
    # converted twice, and before the saved name and the container are decided so both describe the file a person opens. The
    # captions an earlier step embedded are carried through: mov_text inside an mp4, and a straight copy into a container that
    # holds them as they are.
    if vformat:
        ext, args, _need = VIDEO_TARGETS[vformat]
        source = os.path.join(d, f)
        converted = os.path.join(d, "conv." + ext)
        cmd = ["ffmpeg", "-nostdin", "-y", "-protocol_whitelist", "file,crypto,data", "-i", source] + args
        if subs: cmd += ["-c:s", "mov_text" if ext == "mp4" else "copy"]
        cmd += [converted]
        subprocess.run(cmd, check=True, timeout=300, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        if not os.path.exists(converted): raise Bad("convert_failed", "The video could not be converted.")
        os.remove(source)
        f = os.path.basename(converted)
        t["vformat"] = vformat
    t["container"] = f.rsplit(".", 1)[-1].lower()''', 'server: the conversion pass')
    srv = once(srv, '"name", "used", "captions", "container")}', '"name", "used", "captions", "container", "vformat")}',
               'server: the status keys')
    srv = once(srv, "        if b.get('merge') is not None and b['merge'] not in MERGE_FORMATS: raise Bad('bad_merge', 'Invalid container.')",
               """        if b.get('merge') is not None and b['merge'] not in MERGE_FORMATS: raise Bad('bad_merge', 'Invalid container.')
        if b.get('vformat') is not None and b['vformat'] not in VIDEO_TARGETS: raise Bad('bad_vformat', 'Invalid video format.')""",
               'server: the door')
    srv = once(srv, '"ffmpeg": bool(shutil.which("ffmpeg")), "audio": audio_codecs()}',
               '"ffmpeg": bool(shutil.which("ffmpeg")), "audio": audio_codecs(), "video": video_targets()}', 'server: /health')
    srv = once(srv, '            "audio": audio_codecs()}', '            "audio": audio_codecs(), "video": video_targets()}',
               'server: the info answer')
    write('server/app.py', srv)
    print('prep: server/app.py makes the video formats')
else:
    print('prep: server/app.py already makes the video formats')

# 2. the card
b2, _ = named('2')
card = read(b2)
if 'dlVformat' not in card:
    card = once(card, '''  // Round 13204 (downloader): the name a download is saved under.''', CARD + '''  // Round 13204 (downloader): the name a download is saved under.''',
                'the card: the control')
    card = once(card, '    codecLearn(info && info.audio);',
                '    codecLearn(info && info.audio);\n    // Round 13964 (downloader): the video formats travel with the same answer, and the row is painted from them.\n    vformatLearn13964(info && info.video);\n    vformatRow13964();',
                'the card: learning the list')
    if card.count('    if (kind === "video") { capWish13943(body); mergeWish13954(body); }') != 2:
        raise SystemExit('prep: expected the video wish on both download paths')
    card = card.replace('    if (kind === "video") { capWish13943(body); mergeWish13954(body); }',
                        '    if (kind === "video") { capWish13943(body); mergeWish13954(body); vformatWish13964(body); }')
    write(b2, card)
    print('prep: %s offers the video formats' % b2)
else:
    print('prep: the card already offers the video formats')

# 3. the translations
b1, _ = named('1')
t1 = read(b1)
missing = [r for r in ROWS if 'TR_MSG["%s"]' % r[0] not in t1]
if missing:
    anchor = '  TR_MSG["Container:"]'
    if anchor not in t1:
        raise SystemExit('prep: no TR_MSG row to anchor the new translations on')
    end = t1.index('\n', t1.index(anchor))
    block = ('\n  /* Round 13964 (downloader): the video format a download is converted to, in the three languages the app speaks. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % r for r in missing))
    t1 = t1[:end] + block + t1[end:]
    write(b1, t1)
    print('prep: %d translation row(s) added' % len(missing))
else:
    print('prep: the translations are already there')

# 4. the store registry
html = read('index.html')
i, j = html.index('var KEYS = ['), html.index(']', html.index('var KEYS = ['))
seg = html[i:j]
if 'vp-dl-vformat' not in seg:
    seg2 = seg.replace('"vp-dl-merge"', '"vp-dl-merge", "vp-dl-vformat"', 1) if 'vp-dl-merge' in seg else seg + ', "vp-dl-vformat"'
    write('index.html', html[:i] + seg2 + html[j:])
    print('prep: vp-dl-vformat joins the Reset-to-default list')
else:
    print('prep: vp-dl-vformat is already in the Reset-to-default list')

# 5. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 13964 (downloader lane)' not in note:
    section = '''
## Round 13964 (downloader lane): a video download can be converted, and the card can ask for it

Measured before the change, with the download driven against a fake yt-dlp that records its options: `vformat: "mkv"`,
`vcodec: "h264"` and `target: "mp4-small"` all reached it with the same options and no conversion step at all. Audio could be
converted five ways (round 13189) and video zero, so a person who wanted a smaller mp4, a webm, or a container that takes any
codec had no way to ask.

`VIDEO_TARGETS` names four: mp4 (h264 crf 23 + aac 128k), mp4-small (crf 30, scaled to 720p), webm (vp9 + opus) and mkv (a
stream copy, so a remux that needs no encoder and loses nothing). `video_targets()` measures them from the server's own ffmpeg
exactly the way `audio_codecs()` does, and the list travels in `/health` and in the info answer, so the card offers only what
this server can really make. The request field `vformat` is checked with the other request checks - an unknown target, a target
this ffmpeg cannot make, and a target on an audio-only download are all refused before a work directory exists - and the
conversion runs after the trim and the clip size gate and before the saved name and the container are decided, carrying an
embedded caption through it (`-c:s mov_text` for mp4, `-c:s copy` otherwise).

The card gains a Video format row under the container: "Keep as is" (the default, which sends nothing) plus one chip per target
the server reports, remembered on the device (`vp-dl-vformat`, in index.html's Reset-to-default list).

Measured with a real one-second clip driven through `do_download`: mkv comes back h264 in matroska, mp4 comes back h264 in mp4,
webm comes back vp9 in webm, and the status answer's `container` is the file that was actually saved. That measurement caught the
bug the first draft had - the conversion was placed after the container line and after the trim, so it reported the wrong
container and trimmed a converted file.

The guard is `tests/round13964-a-video-format-is-made-and-reported_test.py` through its node wrapper: eight cases, green here and
red on the base (seven errors, one failure), including the three real conversions read back with ffprobe, the three door refusals,
and that a download with no target is untouched.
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


def step(v):
    major, minor = int(v.split('.')[0]), int(v.split('.')[1]) + 1
    if minor > 9:
        major, minor = major + 1, 0
    return '%d.%d.0' % (major, minor)


# land.py allows exactly one step above the base, and --fix-version writes it if this is wrong. The version is derived here so a
# re-apply inside the lock moves with the new base instead of carrying the old number.
want = step(base_pkg['version'])
if pkg['version'] != want:
    write('package.json', read('package.json').replace('"version": "%s"' % pkg['version'], '"version": "%s"' % want, 1))
    print('prep: package.json %s -> %s' % (pkg['version'], want))
else:
    print('prep: package.json is already %s' % want)


# 6. relink and check
def drop_orphan_bundles():
    # A bundle an earlier application relinked is an orphan once the tree is moved back to a base that names the old one: it is
    # untracked, index.html does not name it, and check-bundles refuses to relink until it is gone. Remove those, never a tracked
    # bundle.
    named_now = {named('1')[0], named('2')[0]}
    tracked = set(subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split())
    for f in sorted(glob.glob(os.path.join(ROOT, 'app-*.js'))):
        base = os.path.basename(f)
        if base not in named_now and base not in tracked:
            os.remove(f)
            print('prep: removed the orphan bundle %s' % base)


def carries_its_content(name):
    with open(os.path.join(ROOT, name), 'rb') as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10] == name.split('.')[-2]


drop_orphan_bundles()
for prefix in ('1', '2'):
    tree_name, _head = named(prefix)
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
         'scripts/prep-13964.py', 'server/app.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round13964-a-video-format-is-made-and-reported_test.py',
         'tests/round13964-a-video-format-is-made-and-reported.test.cjs',
         'tests/round13964-the-video-format-choice-reaches-the-request.browser.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-13964.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
