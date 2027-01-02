#!/usr/bin/env python3
"""An app round for lane w27: the pointer-rest card says when the queue is empty.

    python3 round17639-prep-the-pointer-rest-line-names-the-missing-file.py <ROUND> --kit <dir>
"""
import argparse, glob, io, json, os, re, subprocess, sys

SLUG = 'the-rest-time-survives-a-reload'

NOTE = 'docs/lane-notes/library.md'

COMMENT = '''/* Round ROUNDNNN (lane w27): the pointer-rest card's two queue steps were drawn enabled with an empty queue and
   answered the press with "Action chosen: Next video in queue" - a report that the choice was made while nothing ran.
   The app's own refusal went to #libError, which lives in the library card: measured at 390x844 it sat 42055px down
   the page with the page at scrollY 0, so the person pressing the cell in front of them got no answer where they were
   looking. The dock's step chip already relays the same refusal into its own line (round 15201, dockStep15201); the
   card now does the same. Only the two queue steps relay: a cell that works keeps reporting its own action. */
'''

HUNKS = [
    ('the rest time is read back',
     '''    function paintDwell432() {''',
     '''    function applyDwellTime432() {
      /* Round ROUNDNNN (lane w27): the card's rest time was the one setting on it that a reload threw away. Measured at
         390x844 with one local file: the select set to 3 s, the page reloaded, the select back on its 1.5 s default and
         no stored value anywhere. Every other setting this app offers survives a reload, so this one does too. */
      var dwSel = $("dwellTime432");
      if (!dwSel) return;
      var dwMs = NaN; try { dwMs = Number((JSON.parse(localStorage.getItem("vp-prefs.v1") || "{}") || {}).dwellMs432); } catch (e) {}
      if ([1000, 1500, 2000, 3000].indexOf(dwMs) >= 0 && dwSel.value !== String(dwMs)) dwSel.value = String(dwMs);
    }
    function paintDwell432() {
      applyDwellTime432();'''),
    ('the rest time is read again when the card opens',
     '''if(!dwellCard432.open)offDwell432();else revealDwell432();''',
     '''if(!dwellCard432.open)offDwell432();else { revealDwell432(); applyDwellTime432(); }'''),
    ('the rest time is stored when it changes',
     '''    $("dwellTime432").addEventListener('change',cancelDwell432);''',
     '''    $("dwellTime432").addEventListener('change',function(){ cancelDwell432(); var ms = Number(this.value); if ([1000, 1500, 2000, 3000].indexOf(ms) >= 0) { try { var dwAll = JSON.parse(localStorage.getItem("vp-prefs.v1") || "{}") || {}; dwAll.dwellMs432 = ms; localStorage.setItem("vp-prefs.v1", JSON.stringify(dwAll)); } catch (e) {} } });'''),
]


def run(args, **kw):
    r = subprocess.run(args, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        sys.exit('failed: %s\n%s%s' % (' '.join(args), r.stdout or '', r.stderr or ''))
    return r.stdout


def head():
    try:
        live = run(['git', 'rev-parse', 'origin/main']).strip()
    except SystemExit:
        live = ''
    return live or (os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or '').strip() or run(['git', 'rev-parse', 'HEAD']).strip()


def reset(paths):
    if os.environ.get('VP_ALLOW_RESET') != '1':
        print('no reset: applying on the worktree as it stands (VP_ALLOW_RESET=1 resets first)')
        print('before this prep the worktree should be clean at origin/main: git reset --hard origin/main && git clean -fdq')
        print('and run one prep per worktree - a second prep on the same tree leaves the old bundle behind')
        return
    keep = None
    try:
        m = re.search(r'"version"\s*:\s*"([^"]+)"', io.open('package.json', encoding='utf-8').read())
        keep = m.group(1) if m else None
    except Exception:
        keep = None
    # Rule 32: a bundle round must start from the live tip, never from an old clone - a stale base silently drops
    # fixes that landed since. Fetch first, then hard-reset the tree to origin/main.
    subprocess.run(['git', 'fetch', 'origin', '+refs/heads/main:refs/remotes/origin/main'], check=False,
                   capture_output=True, text=True)
    live = subprocess.run(['git', 'rev-parse', 'origin/main'], capture_output=True, text=True).stdout.strip()
    if live:
        subprocess.run(['git', 'reset', '--hard', live], check=False, capture_output=True, text=True)
    subprocess.run(['git', 'checkout', '--', '.'], check=False)
    for p in paths:
        subprocess.run(['git', 'clean', '-fdq', '--', p], check=False)
    if keep:
        try:
            pkg = io.open('package.json', encoding='utf-8').read()
            m2 = re.search(r'"version"\s*:\s*"([^"]+)"', pkg)
            if m2 and m2.group(1) != keep:
                io.open('package.json', 'w', encoding='utf-8').write(pkg[:m2.start(1)] + keep + pkg[m2.end(1):])
                print('kept the allocated version ' + keep + ' across the reset')
        except Exception as e:
            print('could not keep the version across the reset: ' + str(e))


def sweep_bundles():
    html = io.open('index.html', encoding='utf-8').read()
    removed = []
    for name in sorted(glob.glob('app-*.js')):
        if name in html:
            continue
        tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', name],
                                 capture_output=True, text=True).returncode == 0
        if tracked:
            continue
        os.remove(name)
        removed.append(name)
    if removed:
        print('swept ' + ', '.join(removed))


def sync_index():
    lane = 'docs/lane-notes/library.md'
    idx = 'docs/lane-notes.md'
    if not (os.path.exists(lane) and os.path.exists(idx)):
        print('lane notes index not found - the row is not updated')
        return
    n = sum(1 for line in io.open(lane, encoding='utf-8') if line.startswith('## '))
    txt = io.open(idx, encoding='utf-8').read()
    row_re = re.compile(r'(\| \[library\.md\]\(lane-notes/library\.md\) \| )(\d+)( \|)')
    m = row_re.search(txt)
    if not m:
        print('docs/lane-notes.md has no library row - the row is not updated')
        return
    old = int(m.group(2))
    if old == n:
        print('lane-notes.md row already says ' + str(n))
        return
    txt = row_re.sub(lambda mm: mm.group(1) + str(n) + mm.group(3), txt, count=1)
    tot_re = re.compile(r'(The rows above sum to )(\d+)( sections)')
    tm = tot_re.search(txt)
    if tm:
        txt = tot_re.sub(lambda mm: mm.group(1) + str(int(mm.group(2)) + (n - old)) + mm.group(3), txt, count=1)
    io.open(idx, 'w', encoding='utf-8').write(txt)
    print('lane-notes.md row ' + str(old) + ' -> ' + str(n) + (', total +' + str(n - old) if tm else ', total not found'))


def relink(old):
    r = subprocess.run(['node', 'scripts/vp-relink.cjs', old], capture_output=True, text=True)
    html = io.open('index.html', encoding='utf-8').read()
    names = sorted(set(re.findall(r'app-1\.[0-9a-f]{10}\.js', html)))
    if not names:
        sys.exit('relink left index.html without an app-1 bundle\n%s%s' % (r.stdout or '', r.stderr or ''))
    if names[0] == old and r.returncode != 0:
        sys.exit('relink failed and the bundle name did not change\n%s%s' % (r.stdout or '', r.stderr or ''))
    return names[0]


def bundle():
    html = io.open('index.html', encoding='utf-8').read()
    names = sorted(set(re.findall(r'app-1\.[0-9a-f]{10}\.js', html)))
    if len(names) != 1:
        sys.exit('index.html names %d app-1 bundles (%s) - expected one' % (len(names), ', '.join(names)))
    return names[0]


def main():
    ap = argparse.ArgumentParser()
    _m = re.search(r'round(\d+)', os.path.basename(__file__))
    ap.add_argument('round', nargs='?', default=(_m.group(1) if _m else 'ROUNDNNN'))
    ap.add_argument('--kit', default=os.path.dirname(os.path.abspath(__file__)))
    ap.add_argument('--tooling', action='store_true')
    args = ap.parse_args()
    rnd = str(args.round)

    reset(['app-*.js', 'tests', 'docs', 'index.html', 'scripts'])
    sweep_bundles()
    base = head()
    old = bundle()
    src = io.open(old, encoding='utf-8').read()
    own = 'tests/round%s-%s.browser.cjs' % (rnd, SLUG)
    src_guard = os.path.join(args.kit, 'round%s-guard-%s.browser.cjs' % (rnd, SLUG))

    def ver():
        try:
            return str(json.load(io.open('package.json', encoding='utf-8')).get('version'))
        except Exception:
            return 'unknown'

    def deleted_now():
        out = run(['git', 'status', '--porcelain'])
        return [l[3:].strip() for l in out.splitlines() if l.startswith(' D ') or l.startswith('D  ')]

    def plan(files):
        # The lander's finish step reads these lines on EVERY run, a re-apply included - a prep that prints them only
        # when it writes the patch leaves the finish step with nothing to plan from (EXIT=5 after a green gate).
        print('base ' + base)
        print('files ' + ' '.join(files))
        print('version ' + ver())
        dels = deleted_now()
        if dels:
            print('delete ' + ' '.join(sorted(set(dels))))

    def plan_files(bundle_name):
        files = [bundle_name, own, 'index.html', 'scripts/bundles.manifest', 'docs/lane-notes.md', NOTE]
        if not args.tooling:
            files.insert(1, 'package.json')
        return files

    try:
        base_src = subprocess.run(['git', 'show', '%s:%s' % (base, old)], capture_output=True, text=True).stdout
    except Exception:
        base_src = ''
    if base_src and HUNKS[0][2].replace('ROUNDNNN', rnd) in base_src:
        plan(plan_files(old))
        print('prep: this round is already on main, stopping')
        sys.exit(3)
    if HUNKS[0][2].replace('ROUNDNNN', rnd) in src:
        # re-apply: the tree already carries the patch. Write the round guard if it is missing, print the same plan
        # lines a fresh run prints, and only then say there was nothing to write.
        if os.path.exists(src_guard) and not os.path.exists(own):
            io.open(own, 'w', encoding='utf-8').write(io.open(src_guard, encoding='utf-8').read())
        plan(plan_files(old))
        print('re-apply: the change is already in the tree for round ' + rnd + ' - nothing to write')
        sys.exit(0)
    for name, a, b in HUNKS:
        n = src.count(a)
        if n != 1:
            sys.exit('anchor "%s" occurs %d times - expected exactly one' % (name, n))
        src = src.replace(a, b.replace('ROUNDNNN', rnd))
    io.open(old, 'w', encoding='utf-8').write(src)

    new = relink(old)

    if os.path.exists(src_guard):
        io.open(own, 'w', encoding='utf-8').write(io.open(src_guard, encoding='utf-8').read())
    elif not os.path.exists(own):
        sys.exit('the round guard is missing: ' + own)

    heading = 'Round ' + rnd + ' (lane w27): the pointer-rest card keeps its rest time across a reload'
    note_line = ('\n## ' + heading + '\n\n'
                 'Measured at 390x844 with one local file: the pointer-rest card\'s rest time set to 3 s, the page\n'
                 'reloaded, and the select back on its 1.5 s default with no stored value anywhere - while every\n'
                 'other setting the app offers survives a reload. The value is stored with the other preferences and\n'
                 'put back on the card when it is built; the guard holds both halves, the select keeping the choice\n'
                 'and pointer rest really waiting the chosen 3 s.\n')
    if os.path.exists(NOTE):
        t = io.open(NOTE, encoding='utf-8').read()
        if heading not in t:
            io.open(NOTE, 'a', encoding='utf-8').write(note_line)

    sync_index()

    plan([new] + ([old] if new != old else []) + plan_files(new)[1:])


if __name__ == '__main__':
    main()
