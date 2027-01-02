"""Round <N> (w31): the Recommended shelf keeps the history rows it can read, and says once when it drops one.

Measured on the tip at 390x844: a store holding three rows an older build wrote (bare file names, the shape round 13391
keeps on purpose) plus a real file handle in the app's own store. After one reload vp-lphist.v1 was "{}" - all three rows
gone, the handle-backed one too - the shelf drew its single Continue row, and nothing on the page said a word.

Cause: the shelf's reader deletes every key that is not "file:<name>|<size>|<modified>" and writes the cleaned map back
(round 12854). Round 13391's own comment in the same bundle promises the opposite: "A row written before this round keeps
its bare name and is never rewritten by an identity row", and the shelf itself reads both shapes
(hist["file:" + k] || hist[k]). So the filter threw away rows the app still understands, silently, on the first boot of a
new build - a person coming from an older build lost their whole Recommended history.

The filter now keeps every row the shelf can read - the file key or a bare name - and drops only a row nothing can read,
and that drop is named once on the shelf's own line.
"""
import io
import os
import re

ALREADY_MARKER = 'legacyHistoryKeptTODAY'

A_ONE = '''var junk505 = 0;
      Object.keys(hist).forEach(function (k) { var p505 = String(k).split("|"); if (!hist[k] || typeof hist[k] !== "object" || p505.length < 3 || String(k).indexOf("file:") !== 0) { delete hist[k]; junk505++; } });'''

N_ONE = '''var junk505 = 0;
      /* legacyHistoryKeptTODAY */
      /* Round <N> (w31): this filter called every row not keyed "file:<name>|<size>|<modified>" junk, deleted it from the
         map and wrote the cleaned map back once - so the first boot on a new build deleted a person's whole Recommended
         history. Round 13391's own comment in this bundle promises the opposite ("A row written before this round keeps its
         bare name and is never rewritten by an identity row"), and the shelf below reads both shapes
         (hist["file:" + k] || hist[k]). A row the shelf can read is kept now; only a row nothing can read is dropped, and
         the drop is named once. Measured on the base with three legacy rows: the store was {} after one reload, no note. */
      Object.keys(hist).forEach(function (k) {
        var p505 = String(k).split("|"), e505 = hist[k];
        var ok505 = !!e505 && typeof e505 === "object" && !Array.isArray(e505);
        var file505 = ok505 && String(k).indexOf("file:") === 0 && p505.length >= 3;
        var bare505 = ok505 && String(k).indexOf("file:") !== 0 && String(k).trim() !== "" && p505.length >= 1;
        if (!file505 && !bare505) { delete hist[k]; junk505++; }
      });'''

A_TWO = '''      var p505hist16288 = 1;
      if (junk505) { try { localStorage.setItem(HK, JSON.stringify(hist)); } catch (eJ505) { if (window.vpStorageWarning276) window.vpStorageWarning276(); } }'''

N_TWO = '''      var p505hist16288 = 1;
      if (junk505) {
        try { localStorage.setItem(HK, JSON.stringify(hist)); } catch (eJ505) { if (window.vpStorageWarning276) window.vpStorageWarning276(); }
        /* Round <N> (w31): the rows this drop removed were never mentioned - the shelf simply came back shorter. It says
           once, on its own line, how many rows it could not read, so a person is not left guessing where a row went. */
        try {
          if (!window.__vpHJunkSaid505) {
            window.__vpHJunkSaid505 = true;
            var said505 = H("lpRecsMsg505");
            if (said505) {
              said505.textContent = junk505 === 1
                ? T("Skipped 1 history row this app could not read.")
                : T("Skipped {n} history rows this app could not read.").replace("{n}", String(junk505));
            }
          }
        } catch (eS505) {}
      }'''

A_THREE = '''"Skipped {n} subtitle lines whose timing or text could not be used.": ["{n} सबटाइटल पंक्तियाँ छोड़ी गईं, जिनका समय या लिखावट इस्तेमाल नहीं हो सकी.", "{n} સબટાઇટલ પંક્તિઓ છોડી, જેનો સમય કે લખાણ વાપરી શકાયું નહીં."],'''

N_THREE = A_THREE + '''
    "Skipped 1 history row this app could not read.": ["1 पुरानी पंक्ति छोड़ी गई जिसे यह ऐप पढ़ नहीं सका।", "1 જૂની પંક્તિ છોડી ગઈ જે આ ઍપ વાંચી ન શકી."],
    "Skipped {n} history rows this app could not read.": ["{n} पुरानी पंक्तियाँ छोड़ी गईं जिन्हें यह ऐप पढ़ नहीं सका।", "{n} જૂની પંક્તિઓ છોડી ગઈ જે આ ઍપ વાંચી ન શકી."],'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def main():
    # Base-agnostic (main 10:29): this script only edits the bundle index.html names, in place, and says nothing about the
    # name. The prep relinks it with scripts/vp-relink.cjs, which takes the name from the page, renames the file to the hash
    # of its new content, updates the page and the manifest, and prints the WHOLEFILE lines the gate needs. A prep that
    # baked the new name failed every retry once main moved and the tree carried a different app-1 bundle.
    html_now = read('index.html')
    named = re.search(r'src="(app-1(\.[a-f0-9]{10})?\.js)"', html_now)
    if not named:
        raise SystemExit('round: index.html names no app-1 bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round: index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round: ' + old + ' already carries this round - nothing to do')
        return
    for name, anchor in (('filter', A_ONE), ('write-back', A_TWO), ('words', A_THREE)):
        if s.count(anchor) != 1:
            raise SystemExit('round: the ' + name + ' anchor appears ' + str(s.count(anchor)) + ' times')
    s = s.replace(A_ONE, N_ONE, 1).replace(A_TWO, N_TWO, 1).replace(A_THREE, N_THREE, 1)
    io.open(old, 'w', encoding='utf-8', newline='\n').write(s)
    print('round: patched ' + old + ' in place - the prep relinks it')


if __name__ == '__main__':
    main()
