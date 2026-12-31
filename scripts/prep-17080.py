#!/usr/bin/env python3
"""Round 17080 (w12): a reminder dropped for being older than a week says so."""
import glob
import hashlib
import io
import os
import re
import subprocess
import sys

sys.dont_write_bytecode = True
N = 17080
GUARD = 'tests/round%d-a-reminder-older-than-a-week-says-so.browser.cjs' % N
REG = 'docs/guard-health.md'
MANIFEST = 'scripts/bundles.manifest'
INDEX = 'index.html'

CLEAN_OLD = '''    function clean517(v) {
      if (!Array.isArray(v)) return [];
      var now = Date.now(), seen = {};
      return v.filter(function (r) {
        if (!r || typeof r.id !== "string" || !/^[\\w-]{6,15}$/.test(r.id)) return false;
        if (!Number.isFinite(r.at) || r.at < now - 7 * 864e5 || r.at > now + 30 * 864e5) return false;
        var k = r.id + "@" + r.at; if (seen[k]) return false; seen[k] = 1;
        return true;
      }).slice(0, MAX517).map(function (r) {
        return { id: r.id, title: typeof r.title === "string" ? r.title.slice(0, 160) : "", at: Math.round(r.at) };
      });
    }'''

CLEAN_NEW = '''    function clean517(v) {
      /* Round 17080 (w12): a reminder that came due while the page was closed and was never acted on fell out of the
         card after seven days with no word - the row was still in the store, invisible, and the next add or cancel wrote
         the cleaned list back and lost it for good. The card promises "Up to 5 reminders stay saved on this device", so
         the drop is counted here and said out loud in render517. */
      if (!Array.isArray(v)) { clean517.old = 0; return []; }
      var now = Date.now(), seen = {}, old = 0;
      var kept = v.filter(function (r) {
        if (!r || typeof r.id !== "string" || !/^[\\w-]{6,15}$/.test(r.id)) return false;
        if (!Number.isFinite(r.at) || r.at > now + 30 * 864e5) return false;
        if (r.at < now - 7 * 864e5) { old++; return false; }
        var k = r.id + "@" + r.at; if (seen[k]) return false; seen[k] = 1;
        return true;
      }).slice(0, MAX517).map(function (r) {
        return { id: r.id, title: typeof r.title === "string" ? r.title.slice(0, 160) : "", at: Math.round(r.at) };
      });
      clean517.old = old;
      return kept;
    }'''

RENDER_OLD = '''      var rows = read517();
      list517.innerHTML = "";'''

RENDER_NEW = '''      var rows = read517();
      var dropped517 = clean517.old || 0;
      list517.innerHTML = "";
      if (dropped517) {
        var dli517 = document.createElement("li");
        dli517.className = "hint"; dli517.id = "remDropped517";
        dli517.textContent = T("Reminders older than a week were dropped: {n}.").replace("{n}", dropped517);
        list517.appendChild(dli517);
      }'''

TR_OLD = '"Reminder changes could not be saved. Nothing was changed. Try again after freeing storage.": ["रिमाइंडर में बदलाव सेव नहीं हुए. कुछ नहीं बदला. स्टोरेज खाली करके फिर कोशिश करें.", "રિમાઇન્ડરના ફેરફાર સેવ કરી શકાયા નથી. કંઈ બદલાયું નથી. સ્ટોરેજ ખાલી કરીને ફરી પ્રયત્ન કરો."],'

TR_NEW = TR_OLD + '''
      "Reminders older than a week were dropped: {n}.": ["एक सप्ताह से पुराने रिमाइंडर हटा दिए गए: {n}.", "એક અઠવાડિયાથી જૂના રિમાઇન્ડર કાઢી નાખ્યા: {n}."],'''

GUARD_SRC = r'''// GUARD-BUDGET: 90 s - one boot, one card open and one read, measured alone on this box on 2026-12-31.
//
// Round 17080 (w12): the reminder card's hint says "Up to 5 reminders stay saved on this device". A reminder that came due
// while the page was closed and was never acted on was dropped from the card after seven days in silence: the row stayed
// in vp-remind517.v1, invisible, and the next add or cancel wrote the cleaned list back and lost it for good. Measured on
// the base bundle with two rows seeded - one eight days past, one an hour ahead - the card listed only the future one and
// said nothing about the other.
//
// This guard seeds the same two rows and requires the card to say what it dropped, by name of the number.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seeded = await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true }));
    const now = Date.now();
    const rows = [{ id: 'oldrow12345', title: 'Old reminder', at: now - 8 * 864e5 },
                  { id: 'newrow12345', title: 'Soon reminder', at: now + 36e5 }];
    localStorage.setItem('vp-remind517.v1', JSON.stringify(rows));
    return rows.length;
  });
  assert.equal(seeded, 2, 'two reminders are seeded');
  await boot();
  await p.waitForTimeout(1500);
  const opened = await p.evaluate(() => {
    const d = document.getElementById('remindCard517');
    if (!d) return false;
    d.open = true;
    d.dispatchEvent(new Event('toggle'));
    return true;
  });
  assert.ok(opened, 'the reminder card is on the page');
  await p.waitForTimeout(800);
  const st = await p.evaluate(() => {
    const list = document.getElementById('remList517');
    const dropped = document.getElementById('remDropped517');
    return {
      items: list ? [].slice.call(list.querySelectorAll('li')).map(function (li) { return li.textContent.trim(); }) : [],
      dropped: dropped ? dropped.textContent.trim() : null
    };
  });
  assert.ok(st.dropped !== null, 'the card says a reminder was dropped for being older than a week');
  assert.ok(/\b1\b/.test(st.dropped), 'and names how many (' + JSON.stringify(st.dropped) + ')');
  assert.ok(st.items.some(function (t) { return t.indexOf('Soon reminder') >= 0; }),
    'the reminder that is still ahead is listed (' + JSON.stringify(st.items) + ')');
  assert.ok(!st.items.some(function (t) { return t.indexOf('Old reminder') >= 0; }),
    'and the dropped one is not offered as if it were still set');
  assert.deepEqual(errors, []);
  console.log('PASS a reminder dropped for being older than a week is named on the card (' + JSON.stringify(st.dropped) + ')');
});
'''

ROW = """
## A reminder that fell out of the card in silence

The reminder card's hint promises "Up to 5 reminders stay saved on this device, ride your backup". `clean517` drops a row
whose time is more than seven days past, and `read517` cleans before every render, so a reminder that came due while the page
was closed and that nobody acted on stops being listed a week later with no word. The row stays in `vp-remind517.v1`,
invisible, until the next add or cancel writes the cleaned list back - then it is gone for good.

Measured on the base bundle with two rows seeded, one eight days past and one an hour ahead: the card listed only the future
one, the store still held both, and nothing on the card mentioned the other. The person's only clue was a reminder that
quietly stopped existing.

`round17080-a-reminder-older-than-a-week-says-so` seeds the same two rows and requires the card to say what it dropped and
how many, and to keep listing the one that is still ahead. The card shows "Reminders older than a week were dropped: 1." in
the app's own translated sentence, above the list. Red-first: on the base bundle the line does not exist and the guard fails
at "the card says a reminder was dropped for being older than a week".

The cleaner still drops the row - a reminder from eight days ago is not something to fire - but it says so now, which is the
rule this register keeps arriving at: a thing the app takes away without a word reads as a bug even when the rule behind it
is right.
"""


def run(*args):
    return subprocess.run(list(args), capture_output=True, text=True).stdout.strip()


def main():
    base_env = os.environ.get('VP_BASE')
    if base_env:
        subprocess.run(['git', 'reset', '--hard', '--quiet', base_env], check=True)
    base = run('git', 'rev-parse', 'HEAD')
    # First, as main's rule says: the tree holds exactly the bundles the base's index.html names. Without this a
    # re-apply inside the lock finds the previous attempt's module beside the base's and refuses with two of them.
    subprocess.run(['sh', 'scripts/keep-base-bundle.sh', os.environ.get('VP_TREE_BASE', 'origin/main')], check=True)
    for stray in sorted(glob.glob('app-*.js')):
        if ('"%s"' % stray) not in io.open('index.html', encoding='utf-8').read():
            os.remove(stray)
            print('prep: removed the stray bundle %s' % stray)

    mods = [f for f in sorted(glob.glob('app-1.*.js')) if 'vp-remind517.v1' in io.open(f, encoding='utf-8', errors='replace').read()]
    if len(mods) != 1:
        sys.exit('prep: the reminder block is in %d app-1 modules (%s)' % (len(mods), ', '.join(mods)))
    old = mods[0]
    src = io.open(old, encoding='utf-8').read()
    if CLEAN_NEW in src:
        new, data = old, src.encode('utf-8')
    else:
        for name, needle, count in (('clean517', CLEAN_OLD, 1), ('render517', RENDER_OLD, 1), ('TR_MSG', TR_OLD, 1)):
            if src.count(needle) != count:
                sys.exit('prep: the %s shape is not the one this round replaces (%d)' % (name, src.count(needle)))
        out = src.replace(CLEAN_OLD, CLEAN_NEW, 1).replace(RENDER_OLD, RENDER_NEW, 1).replace(TR_OLD, TR_NEW, 1)
        data = out.encode('utf-8')
        new = 'app-%s.%s.js' % (old.split('.')[0].split('-')[1], hashlib.sha1(data).hexdigest()[:10])
        io.open(new, 'wb').write(data)
        if new != old and os.path.exists(old):
            os.remove(old)
    if new != old:
        man = io.open(MANIFEST, encoding='utf-8').read()
        man = re.sub(r'^%s .*$' % re.escape(old), '%s %s' % (new, new.split('.')[-2]), man, flags=re.M)
        io.open(MANIFEST, 'w', encoding='utf-8').write(man)
        html = io.open(INDEX, encoding='utf-8').read()
        html = html.replace('<script src="%s"></script>' % old, '<script src="%s"></script>' % new)
        io.open(INDEX, 'w', encoding='utf-8').write(html)

    io.open(GUARD, 'w', encoding='utf-8').write(GUARD_SRC)
    reg = io.open(REG, encoding='utf-8').read()
    if '## A reminder that fell out of the card in silence' not in reg:
        io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

    files = [INDEX, MANIFEST, new, GUARD, REG, 'package.json', 'scripts/prep-%d.py' % N]
    files = [f for f in dict.fromkeys(files) if os.path.exists(f)]
    declared = files + ([old] if old != new else [])
    mod = 'scripts/patch-module-%d.py' % N
    subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + declared, check=True, stdout=subprocess.DEVNULL,
                   env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
    print('base ' + base)
    print('files ' + ' '.join(files))
    print('delete ' + (old if old != new else ''))
    print('patch ' + mod)
    print('prep: bundle %s -> %s (%d bytes)' % (old, new, len(data)))


if __name__ == '__main__':
    main()
