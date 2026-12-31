#!/bin/sh
# Round <N> (w16): the translation-gap page counts the table the bundle has now.
# Idempotent; reads VP_NUM for the round number. docs only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
[ -f "scripts/round-$N-gapcount-prep.sh" ] || cp "$0" "scripts/round-$N-gapcount-prep.sh"
BASE="${VP_BASE:-origin/main}"
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
if [ -f scripts/keep-base-bundle.sh ]; then sh scripts/keep-base-bundle.sh "$BASE"; fi
python3 - <<'PY'
import re
DOC = 'docs/lane-notes/translation-gaps.md'
doc = open(DOC, encoding='utf-8').read()
if 'eW16gapcount' in doc:
    print('prep: the gap page already counts this table')
else:
    m = re.search(r'\| sentences in the table \| (\d+) \|', doc)
    if not m:
        raise SystemExit('prep: the count line is not in the gap page')
    # the number the guard measures: every row the page writes, across all three shapes
    import subprocess, json
    out = subprocess.run(['node', '-e', r'''
const path=require("path");const root=process.cwd();
const bundle=require("./tests/page-source.cjs")(root);
const unq=(s)=>{try{return JSON.parse("\""+s+"\"")}catch(e){return s}};
const table=new Set(require("./tests/translation-rows.cjs")(root));
const used=new Set();
for(const m of bundle.matchAll(/\bT\(\s*"((?:[^"\\]|\\.){2,200})"/g)) used.add(unq(m[1]));
const missing=[...used].filter((s)=>!table.has(s)&&s.trim()&&s.trim()!=="...").sort();
console.log(JSON.stringify({rows:table.size, missing:missing.length}));
'''], capture_output=True, text=True)
    if out.returncode != 0:
        raise SystemExit('prep: could not measure the table: ' + out.stderr[-300:])
    data = json.loads(out.stdout.strip().splitlines()[-1])
    doc = doc[:m.start(1)] + str(data['rows']) + doc[m.end(1):]
    doc = doc.rstrip('\n') + '\n\n<!-- eW16gapcount: the count above is measured, not typed - the guard re-measures it on every run. -->\n'
    open(DOC, 'w', encoding='utf-8', newline='\n').write(doc)
    print('prep: the gap page counts %d rows (%d sentence(s) still in English)' % (data['rows'], data['missing']))
PY
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-gapcount.py" "$BASE" docs/lane-notes/translation-gaps.md "scripts/round-$N-gapcount-prep.sh" >/dev/null
echo "base $BASE"
echo "files docs/lane-notes/translation-gaps.md scripts/round-$N-gapcount-prep.sh"
echo "patch /tmp/module-$N-gapcount.py"
