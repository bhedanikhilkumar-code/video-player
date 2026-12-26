#!/usr/bin/env python3
# Round 13616 (w11): a backup that cannot start says so instead of leaving "Backup saved" standing.
import glob, hashlib, os, subprocess, sys

ROUND = '13616'

OLD_SAVE = """  function vpSaveBackup282() {
    var data = vpBuildBackup282();
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);"""

NEW_SAVE = """  function vpSaveBackup282() {
    var data = vpBuildBackup282();
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    // Round 13616 (w11): this function set "Backup saved" whether or not the download started. URL.createObjectURL can
    // throw (a browser that blocks blob downloads, a locked-down profile), and the throw escaped the click listener, so
    // the card kept whatever it said last - after an earlier backup, a confident "Backup saved (0 queued, ...)" for a file
    // that never left. Measured on the base: a healthy backup then a blocked one, the card reads the identical sentence.
    // The favourite path in this same app refuses honestly ("Could not save: browser storage is full or blocked...");
    // this path now refuses too, and the success line is only written once the download has been started.
    var bkStarted = false;
    try {
      a.href = URL.createObjectURL(blob);
      bkStarted = true;
    } catch (eStart) { bkStarted = false; }"""

OLD_CLICK = """    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    libBackupMsg.textContent = T("Backup saved")"""

NEW_CLICK = """    try {
      document.body.appendChild(a); a.click(); a.remove();
    } catch (eClick) { bkStarted = false; try { a.remove(); } catch (eRemove) {} }
    if (!bkStarted) {
      libBackupMsg.textContent = T("Could not save a backup: this browser would not start the download. Nothing was saved - use the copy button instead.");
      return false;
    }
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    libBackupMsg.textContent = T("Backup saved")"""

TR_OLD = """   "Backup saved": ["\u092c\u0948\u0915\u0905\u092a \u0938\u0947\u0935 \u0939\u0941\u0906", "\u0aac\u0ac7\u0a95\u0a85\u0aaa \u0ab8\u0ac7\u0ab5 \u0aa5\u0aaf\u0ac1\u0a82"],"""
TR_NEW = TR_OLD + """
    "Could not save a backup: this browser would not start the download. Nothing was saved - use the copy button instead.": ["\u092c\u0948\u0915\u0905\u092a \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0939\u094b \u0938\u0915\u093e: \u092f\u0939 \u092c\u094d\u0930\u093e\u0909\u091c\u093c\u0930 \u0921\u093e\u0909\u0928\u0932\u094b\u0921 \u0936\u0941\u0930\u0942 \u0928\u0939\u0940\u0902 \u0915\u0930\u0928\u0947 \u0926\u093f\u092f\u093e. \u0915\u0941\u091b \u092d\u0940 \u0938\u0947\u0935 \u0928\u0939\u0940\u0902 \u0939\u0941\u0906 - \u0907\u0938\u0915\u0947 \u092c\u091c\u093e\u092f \u0915\u0949\u092a\u0940 \u092c\u091f\u0928 \u0907\u0938\u094d\u0924\u0947\u092e\u093e\u0932 \u0915\u0930\u0947\u0902.", "\u0aac\u0ac7\u0a95\u0a85\u0aaa \u0ab8\u0ac7\u0ab5 \u0aa5\u0a88 \u0ab6\u0a95\u0acd\u0aaf\u0ac1\u0a82 \u0aa8\u0ab9\u0ac0\u0a82: \u0a86 \u0aac\u0acd\u0ab0\u0abe\u0a89\u0a9d\u0ab0\u0ac7 \u0aa1\u0abe\u0a89\u0aa8\u0ab2\u0acb\u0aa1 \u0ab6\u0ab0\u0ac2 \u0aa5\u0ab5\u0abe \u0aa6\u0ac0\u0aa7\u0ac1\u0a82 \u0aa8\u0ab9\u0ac0\u0a82. \u0a95\u0a82\u0a88 \u0aaa\u0aa3 \u0ab8\u0ac7\u0ab5 \u0aa5\u0aaf\u0ac1\u0a82 \u0aa8\u0aa5\u0ac0 - \u0aa4\u0ac7\u0aa8\u0abe \u0aac\u0aa6\u0ab2\u0ac7 \u0a95\u0acb\u0aaa\u0ac0 \u0aac\u0a9f\u0aa8 \u0ab5\u0abe\u0aaa\u0ab0\u0acb."],"""


def main():
    named = ''
    try:
        html = open('index.html', encoding='utf8').read()
        for cand in sorted(glob.glob('app-1.*.js')):
            if cand in html:
                named = cand
                break
    except OSError:
        named = ''
    app1 = sys.argv[1] if len(sys.argv) > 1 else (named or (sorted(glob.glob('app-1.*.js')) or [''])[0])
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    if 'var bkStarted = false;' in s and 'Nothing was saved - use the copy button instead.' in s:
        print('apply: already applied')
        return 0
    for name, anchor in (('save', OLD_SAVE), ('click', OLD_CLICK), ('tr', TR_OLD)):
        if s.count(anchor) != 1:
            print('apply: the %s anchor appears %d times, expected 1' % (name, s.count(anchor)))
            return 2
    s = s.replace(OLD_SAVE, NEW_SAVE).replace(OLD_CLICK, NEW_CLICK).replace(TR_OLD, TR_NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: a backup that cannot start says so')
    data = open(app1, 'rb').read()
    newname = 'app-1.%s.js' % hashlib.sha1(data).hexdigest()[:10]
    if newname != app1:
        os.rename(app1, newname)
        html = open('index.html', encoding='utf8').read()
        if app1 not in html:
            print('apply: index.html does not name %s' % app1)
            return 4
        open('index.html', 'w', encoding='utf8').write(html.replace(app1, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 5
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 6
        print('apply: relinked %s -> %s' % (app1, newname))
    try:
        open('/tmp/round-%s-bundle.txt' % ROUND, 'w', encoding='utf8').write(app1 + '\n' + newname + '\n')
    except OSError as e:
        print('apply: could not record the bundle names: %s' % e)
        return 7
    return 0


if __name__ == '__main__':
    sys.exit(main())
