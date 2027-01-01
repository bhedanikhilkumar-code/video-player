#!/bin/sh
# Round $N (w19): the continue card says when its search hides videos from its text file and its copied list.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N="${VP_NUM:-17520}"
GUARD="tests/round-$N-continue-card-names-the-videos-its-search-hides.browser.cjs"
PREP="scripts/round-$N-continue-card-hidden-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
if ! git reset --hard --quiet "${VP_BASE:-HEAD}"; then
  echo "prep: REFUSED - the reset failed, so this tree may still be on the old tip. Nothing was written."
  exit 4
fi
git clean -fdq "app-*.js" 2>/dev/null || true
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
OLD1=$(git show "$BASE:index.html" | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
if git show "$BASE:$OLD1" | grep -aq 'video is hidden by the filters'; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
cat > /tmp/contkit-apply.py <<'PREP_EOF_APPLY'
import io, sys

def apply(path):
    s = io.open(path, encoding='utf-8', newline='').read()
    orig = s
    hits = []

    # 1. the two sentences and the helper, just above the text-file chip
    anchor = '  var contTxtBtn = $("contTxtBtn");'
    assert s.count(anchor) == 1, 'anchor count %d' % s.count(anchor)
    block = '''  // Round <N>: the library search narrows this card too (rounds 222 and 5630), so Save as text file and Copy list act
  // on the rows it draws - and when it hides some of them the file and the copied list hold fewer videos with nothing
  // said. The all-hidden case already spoke ("The filters hide every video"); the line now names the rows it hides.
  Object.assign(TR_MSG, {
    "1 video is hidden by the filters.": ["1 \\u0935\\u0940\\u0921\\u093f\\u092f\\u094b \\u092b\\u093c\\u093f\\u0932\\u094d\\u091f\\u0930 \\u0938\\u0947 \\u091b\\u093f\\u092a\\u093e \\u0939\\u0941\\u0906 \\u0939\\u0948.", "1 \\u0ab5\\u0abf\\u0aa1\\u0abf\\u0aaf\\u0acb \\u0aab\\u0abf\\u0ab2\\u0acd\\u0a9f\\u0ab0\\u0aa5\\u0ac0 \\u0a9b\\u0ac1\\u0aaa\\u0abe\\u0aaf\\u0ac7\\u0ab2\\u0acb \\u0a9b\\u0ac7."],
    "videos are hidden by the filters.": ["\\u0935\\u0940\\u0921\\u093f\\u092f\\u094b \\u092b\\u093c\\u093f\\u0932\\u094d\\u091f\\u0930 \\u0938\\u0947 \\u091b\\u093f\\u092a\\u0947 \\u0939\\u0941\\u090f \\u0939\\u0948\\u0902.", "\\u0ab5\\u0abf\\u0aa1\\u0abf\\u0aaf\\u0acb \\u0aab\\u0abf\\u0ab2\\u0acd\\u0a9f\\u0ab0\\u0aa5\\u0ac0 \\u0a9b\\u0ac1\\u0aaa\\u0abe\\u0aaf\\u0ac7\\u0ab2\\u0abe \\u0a9b\\u0ac7."]
  });
  function contHidden5600() {
    var all5600 = (typeof continueItems !== "undefined" && continueItems) ? continueItems.filter(continueEligible266) : [];
    var shown5600 = contVisible().filter(continueEligible266);
    var n5600 = Math.max(0, all5600.length - shown5600.length);
    return n5600 ? " " + (n5600 === 1 ? T("1 video is hidden by the filters.") : n5600 + " " + T("videos are hidden by the filters.")) : "";
  }
  window.__contHidden5600 = contHidden5600;
'''
    s = s.replace(anchor, block + anchor, 1)
    hits.append('block')

    # 2. the text-file line names them
    old_txt = 'toast(T("Started the text file download.") + " " + T("If no file appears, use Copy list - it copies the same list to your clipboard."));'
    assert s.count(old_txt) == 1, 'txt count %d' % s.count(old_txt)
    s = s.replace(old_txt, 'toast(T("Started the text file download.") + " " + T("If no file appears, use Copy list - it copies the same list to your clipboard.") + (window.__contHidden5600 ? window.__contHidden5600() : ""));', 1)
    hits.append('txt')

    # 3. copyLibList takes an optional sentence to append to its success line
    old_sig = '  function copyLibList(items, emptyMsg, okMsg, btn, lineExtra, nameOf, cardEl) {'
    assert s.count(old_sig) == 1, 'sig count %d' % s.count(old_sig)
    s = s.replace(old_sig, '  function copyLibList(items, emptyMsg, okMsg, btn, lineExtra, nameOf, cardEl, afterMsg) {', 1)
    old_done = 'function done(ok) { if (ok) copyTick(btn); toast(ok ? T(okMsg) : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); }'
    assert s.count(old_done) == 1, 'done count %d' % s.count(old_done)
    s = s.replace(old_done, 'function done(ok) { if (ok) copyTick(btn); toast(ok ? T(okMsg) + (afterMsg || "") : T("Could not copy - the browser would not let this page use the clipboard. Select the text and copy it by hand.")); }', 1)
    hits.append('copyLibList')

    # 4. the Continue watching Copy list chip passes it
    old_call = '"Continue watching list copied", contCopyBtn, function (x) { return typeof x.t === "number" && x.t >= 10 ? " (" + T("left at ") + fmt(x.t) + ")" : ""; }, null, $("continueList"));'
    assert s.count(old_call) == 1, 'call count %d' % s.count(old_call)
    s = s.replace(old_call, '"Continue watching list copied", contCopyBtn, function (x) { return typeof x.t === "number" && x.t >= 10 ? " (" + T("left at ") + fmt(x.t) + ")" : ""; }, null, $("continueList"), (window.__contHidden5600 ? window.__contHidden5600() : ""));', 1)
    hits.append('call')

    assert s != orig
    io.open(path, 'w', encoding='utf-8', newline='').write(s)
    return hits

if __name__ == '__main__':
    print('patched %s: %s' % (sys.argv[1], ', '.join(apply(sys.argv[1]))))

PREP_EOF_APPLY
python3 /tmp/contkit-apply.py "$OLD1"
NEW1=$(python3 - "$OLD1" <<'PREP_EOF_RELINK'
import hashlib, io, os, re, sys
old = sys.argv[1]
src = io.open(old, 'rb').read()
new = 'app-1.%s.js' % hashlib.sha1(src).hexdigest()[:10]
if new == old:
    print(old)
    raise SystemExit(0)
io.open(new, 'wb').write(src)
os.remove(old)
html = io.open('index.html', encoding='utf-8', newline='').read()
assert old in html, 'index.html names no ' + old
io.open('index.html', 'w', encoding='utf-8', newline='').write(html.replace(old, new))
man = io.open('scripts/bundles.manifest', encoding='utf-8').read()
man = re.sub(r'app-1\.[0-9a-f]{10}\.js', new, man)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='').write(man)
print(new)
PREP_EOF_RELINK
)
cat > "$GUARD" <<'PREP_EOF_GUARD'
/* Round <N>: the Continue watching card says when its search hides videos from Save as text file and Copy list.
   Measured on the base 2027-01-01: with four half-watched videos on the card and "alpha" in the library search, the
   card drew one row and both chips acted on that one row - the file held one video and the copied list held one - while
   the line said only "Started the text file download." The all-hidden case already speaks ("The filters hide every
   video - nothing to save."); the partial case said nothing. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [], hist: [
        { id: 'aaa00000001', title: 'alpha one', t: 30, dur: 100 },
        { id: 'bbb00000002', title: 'beta two', t: 30, dur: 100 },
        { id: 'ccc00000003', title: 'gamma three', t: 30, dur: 100 },
        { id: 'ddd00000004', title: 'delta four', t: 30, dur: 100 }
      ]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForFunction(() => document.querySelectorAll('#continueList li[data-libvid]').length === 4, null, { timeout: 20000 });

  // The search narrows the card itself, so the chips follow the rows it draws (rounds 222, 5630).
  await p.evaluate(() => {
    const s = document.getElementById('libSearch');
    s.value = 'alpha';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForFunction(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#continueList li[data-libvid]'));
    let hidden = 0;
    rows.forEach((li) => { if (li.style.display === 'none') hidden++; });
    return rows.length === 4 && hidden === 3;
  }, null, { timeout: 20000 });

  const press = (id) => p.evaluate((bid) => new Promise((resolve) => {
    const seen = [];
    const mo = new MutationObserver(() => {
      const t = document.getElementById('vpToast');
      const now = t && t.textContent ? t.textContent.trim() : '';
      if (now && seen[seen.length - 1] !== now) seen.push(now);
    });
    mo.observe(document.body, { subtree: true, childList: true, characterData: true });
    const b = document.getElementById(bid);
    if (!b) { mo.disconnect(); return resolve({ msg: 'button not found' }); }
    b.click();
    setTimeout(() => {
      mo.disconnect();
      const t = document.getElementById('vpToast');
      resolve({ msg: seen.join(' | ') || (t ? (t.textContent || '').trim() : '') });
    }, 1200);
  }), id);

  const txt = await press('contTxtBtn');
  assert.match(txt.msg, /Started the text file download/, 'the text-file line says the download started: ' + txt.msg.slice(0, 200));
  assert.match(txt.msg, /3 videos are hidden by the filters/, 'and names the three videos the search hid from the file: ' + txt.msg.slice(0, 200));

  const cop = await press('contCopyBtn');
  assert.match(cop.msg, /Continue watching list copied/, 'the copy line says the list was copied: ' + cop.msg.slice(0, 200));
  assert.match(cop.msg, /3 videos are hidden by the filters/, 'and names the three videos the search hid from the copied list: ' + cop.msg.slice(0, 200));

  // With the search cleared every row is back, so the line says nothing about hidden videos.
  await p.evaluate(() => {
    const s = document.getElementById('libSearch');
    s.value = '';
    s.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForFunction(() => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#continueList li[data-libvid]'));
    return rows.length === 4 && rows.every((li) => li.style.display !== 'none');
  }, null, { timeout: 20000 });
  const clean = await press('contTxtBtn');
  assert.ok(!/hidden by the filters/.test(clean.msg), 'with no search the line says nothing about hidden videos: ' + clean.msg.slice(0, 200));
  assert.match(clean.msg, /Started the text file download/, 'and still says the download started: ' + clean.msg.slice(0, 200));

  // The sentences are the app's own, so they arrive in the reader's language: a row missing its Hindi or
  // Gujarati half would show English there.
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await boot();
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 });
    await p.waitForFunction(() => document.querySelectorAll('#continueList li[data-libvid]').length === 4, null, { timeout: 20000 });
    await p.evaluate(() => {
      const s = document.getElementById('libSearch');
      s.value = 'alpha';
      s.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForFunction(() => {
      const rows = Array.prototype.slice.call(document.querySelectorAll('#continueList li[data-libvid]'));
      let hidden = 0;
      rows.forEach((li) => { if (li.style.display === 'none') hidden++; });
      return rows.length === 4 && hidden === 3;
    }, null, { timeout: 20000 });
  };
  for (const [lang, script, sample] of [['hi', /[\u0900-\u097F]/, '\u091b\u093f\u092a\u0947'], ['gu', /[\u0A80-\u0AFF]/, '\u0a9b\u0ac1\u0aaa\u0abe\u0aaf\u0ac7\u0ab2\u0abe']]) {
    await setLang(lang);
    const got = await press('contTxtBtn');
    assert.match(got.msg, script, 'the ' + lang + ' line is in its own script: ' + got.msg.slice(0, 200));
    assert.match(got.msg, new RegExp(sample), 'and names the hidden videos in ' + lang + ': ' + got.msg.slice(0, 200));
    assert.ok(!/hidden by the filters/.test(got.msg), 'no English half is left in the ' + lang + ' line: ' + got.msg.slice(0, 200));
  }

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS the continue card names the videos its search hides from Save as text file and Copy list, and says nothing when nothing is hidden');
});

PREP_EOF_GUARD
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ /tmp/contkit-apply.py
chmod a-w tests/fixtures 2>/dev/null || true
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-continue-hidden.py" "$BASE" "$NEW1" "$OLD1" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-continue-hidden.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-continue-hidden.py"
echo "base $BASE"
echo "files $NEW1 index.html scripts/bundles.manifest package.json $GUARD $PREP"
echo "delete $OLD1"
echo "patch /tmp/module-$N-continue-hidden.py"
