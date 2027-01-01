#!/bin/sh
# Round <N> (w16): a whole English sentence is not a name - the wrap that gives an English name inside a Hindi or Gujarati
# sentence its own lang="en" also took whole English sentences, which marks an untranslated string as handled.
# Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-a-whole-english-sentence-is-not-marked-as-a-name.browser.cjs"
[ -f "scripts/round-$N-overwrap-prep.sh" ] || cp "$0" "scripts/round-$N-overwrap-prep.sh"
BASE="${VP_BASE:-origin/main}"
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import re, sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8', newline='').read()
MARK = 'eW16overwrap' + N
if MARK in html:
    # Round 17119 (fleet rule, main 1 Jan): the reset put this tree on the live tip, so a marker here means the round is
    # already on main. Exit 3 and let the lander abort - a prep that carries on commits an empty shell.
    print('prep: this round is already on main (marker %s is in the base), stopping' % MARK)
    raise SystemExit(3)
else:
    RULE = ('      /* Round ' + N + ' (w16): a name, not a word the app can say in the page\'s own language, and not a whole\n'
            '         sentence. Two cases measured on the tip: "Settings" inside #backgroundHelp-body is wrapped although the app\n'
            '         has a translation row for it (w24), so a Hindi page shows the English word marked as English instead of\n'
            '         translating it; and a whole English sentence was wrapped in #backgroundHelp, which says the page handled a\n'
            '         string that still needs translating. So: if the app has a translation for the run, leave it alone; if the\n'
            '         node is a whole sentence (more than four words) and carries no page script, leave it alone too. ' + MARK + ' */\n'
            '      var runT = t.trim();\n'
            '      if (runT.length >= 3 && typeof window.T === "function") { try { var trT = window.T(runT); if (trT && trT !== runT) return; } catch (eT) {} }\n'
            '      if (!HI.test(t) && !GU.test(t) && runT.split(/\\s+/).length > 4) return;\n')
    pat = re.compile(r'^( *)if \(!host \|\| host\.closest\(\'\[lang="en"\]\'\)[^\n]*\n', re.M)
    out, n = [], 0
    pos = 0
    for m in pat.finditer(html):
        out.append(html[pos:m.end()])
        out.append(RULE)
        pos = m.end()
        n += 1
    out.append(html[pos:])
    if n == 0:
        raise SystemExit('prep: none of the wrap hooks is in this index.html')
    joined = ''.join(out)
    # the wrap may run before window.T exists (the bundle defines it), so the rule alone leaves spans behind: a second pass
    # unwraps any span whose text the app can translate now, and every sweep runs it after the wrap.
    UNWRAP = ('  function unwrapTranslatable(root) {\n'
              '    if (typeof window.T !== "function") return 0;\n'
              '    var made = 0, spans = root.querySelectorAll(\'span[lang="en"]\');\n'
              '    for (var i = 0; i < spans.length; i++) {\n'
              '      var s = spans[i], t = (s.textContent || "").trim();\n'
              '      if (!t || t.length < 3) continue;\n'
              '      var tr = null;\n'
              '      try { tr = window.T(t); } catch (e) { continue; }\n'
              '      if (tr && tr !== t) { var tn = document.createTextNode(s.textContent); s.parentNode.replaceChild(tn, s); made++; }\n'
              '    }\n'
              '    return made;\n'
              '  }\n')
    joined = joined.replace('  function sweep() {', UNWRAP + '  function sweep() {')
    joined = joined.replace('      wrapRun(root);', '      wrapRun(root);\n      unwrapTranslatable(root);')
    open('index.html', 'w', encoding='utf-8', newline='\n').write(joined)
    print('prep: %d wrap hook(s) leave a whole English sentence alone now' % n)
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-overwrap.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
# The eight guards of the earlier wrap rounds hold "zero bare Latin runs", and this round deliberately leaves a word the app
# can translate bare, so the same assertion counts only the runs the app cannot translate. One mechanical change, one commit.
python3 - <<'PYG'
import glob, re
files = []
for n in ('16757', '16895', '16933', '17002', '17017', '17036', '17057', '17074'):
    files += glob.glob('tests/round%s-*.browser.cjs' % n)
done = 0
for f in files:
    src = open(f, encoding='utf-8').read()
    if 'window.T(run) !== run' in src or 'window.T(r.run) !== r.run' in src:
        continue
    out = src
    # the install-card guard (16757) filters its runs by language
    out = out.replace(
        "const bare = s.runs.filter((r) => (r.lang || '').toLowerCase() !== 'en');",
        "const bare = s.runs.filter((r) => (r.lang || '').toLowerCase() !== 'en' && !(r.run.length >= 3 && typeof window.T === 'function' && window.T(r.run) !== r.run));")
    # the single-line form
    out = out.replace(
        "if (lang === 'en') wrapped.push(run); else bare.push({ run, lang });",
        "if (lang === 'en') wrapped.push(run);\n          else if (!(run.length >= 3 && typeof window.T === 'function' && window.T(run) !== run)) bare.push({ run, lang });")
    # the multi-line form with a where field
    out = re.sub(r"( *)else bare\.push\(\{ run, lang(.*?)\}\);",
                 lambda m: m.group(1) + "else if (!(run.length >= 3 && typeof window.T === 'function' && window.T(run) !== run)) bare.push({ run, lang" + m.group(2) + "});",
                 out)
    if out != src:
        open(f, 'w', encoding='utf-8', newline='\n').write(out)
        done += 1
        print('prep: %s counts only the runs the app cannot translate' % f)
    else:
        print('prep: %s did not match the bare-run assertion - check it' % f)
print('prep: %d guard file(s) changed' % done)
PYG

# package.json is declared, not bumped: land.py writes the version inside the lock. The ledger is a hash declaration only.
python3 scripts/mkpatch.py "/tmp/module-$N-overwrap.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-overwrap-prep.sh" tests/round16757-an-english-name-inside-a-hindi-sentence-carries-its-language.browser.cjs tests/round16895-the-english-names-in-the-hint-cards-carry-their-language.browser.cjs tests/round16933-the-english-words-in-the-tip-and-deck-cards-carry-their-language.browser.cjs tests/round17002-the-storage-card-names-english-in-its-own-language.browser.cjs tests/round17017-the-cards-built-after-paint-name-english-in-their-own-language.browser.cjs tests/round17036-the-workshop-cards-name-english-in-their-own-language.browser.cjs tests/round17057-the-analysis-cards-name-english-in-their-own-language.browser.cjs tests/round17074-the-format-cards-name-english-in-their-own-language.browser.cjs >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_41 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-overwrap.py"
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-overwrap-prep.sh tests/round16757-an-english-name-inside-a-hindi-sentence-carries-its-language.browser.cjs tests/round16895-the-english-names-in-the-hint-cards-carry-their-language.browser.cjs tests/round16933-the-english-words-in-the-tip-and-deck-cards-carry-their-language.browser.cjs tests/round17002-the-storage-card-names-english-in-its-own-language.browser.cjs tests/round17017-the-cards-built-after-paint-name-english-in-their-own-language.browser.cjs tests/round17036-the-workshop-cards-name-english-in-their-own-language.browser.cjs tests/round17057-the-analysis-cards-name-english-in-their-own-language.browser.cjs tests/round17074-the-format-cards-name-english-in-their-own-language.browser.cjs"
echo "patch /tmp/module-$N-overwrap.py"
