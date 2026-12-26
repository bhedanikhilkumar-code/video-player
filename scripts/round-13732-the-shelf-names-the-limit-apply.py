#!/usr/bin/env python3
# Round 13732 (w11): the shelf names the limit it refused for.
import glob, hashlib, os, subprocess, sys

ROUND = '13732'

OLD1 = """    async function save(f){
      if(!f||!f.size||f.size>100*1048576||!(/^(audio|video)\\//.test(f.type)||/\\.(mp4|webm|mkv|mov|m4v|mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i.test(f.name)))return 'failed';"""
NEW1 = """    /* Round 13732 (w11): a file the shelf would not take was answered with "Choose audio or video files within the shelf
       limits" - true, and no help at all to someone at 180 MB adding a 90 MB file, who has to work out which of three limits
       they hit. save() now says which one stopped it and the arithmetic behind it, and the status line prints that instead. */
    var why437 = "";
    function shelfSize437(b){ return (typeof window.__vpSize9485 === "function") ? window.__vpSize9485(b) : ((b / 1048576).toFixed(1) + " MB"); }
    async function save(f){
      if(!f||!f.size){ why437 = T("That file is empty, so there is nothing to copy."); return 'failed'; }
      if(!(/^(audio|video)\\//.test(f.type)||/\\.(mp4|webm|mkv|mov|m4v|mp3|m4a|aac|ogg|oga|opus|wav|flac)$/i.test(f.name))){ why437 = T("Only audio and video files can be copied to the shelf."); return 'failed'; }
      if(f.size>100*1048576){ why437 = T("That file is {size} and one file can be at most 100 MB.").replace("{size}", shelfSize437(f.size)); return 'failed'; }"""

OLD2 = """      if(ok10510.length>=20||by10510+f.size>250*1048576)return 'failed';"""
NEW2 = """      if(ok10510.length>=20){ why437 = T("The shelf holds {n} files at most and it already holds {have}.").replace("{n}", 20).replace("{have}", ok10510.length); return 'failed'; }
      if(by10510+f.size>250*1048576){ why437 = T("That file is {need} and the shelf has {free} free of its 250 MB.").replace("{need}", shelfSize437(f.size)).replace("{free}", shelfSize437(Math.max(0, 250*1048576 - by10510))); return 'failed'; }"""

OLD3 = """if(counts.failed){statusExtra="Choose audio or video files within the shelf limits. If storage is full or unavailable, remove a copy and try again. Originals are unchanged.";paintStatus();}"""
NEW3 = """if(counts.failed){statusExtra=(why437||T("Choose audio or video files within the shelf limits."))+" "+T("Remove a copy and try again. Originals are unchanged.");paintStatus();}"""

TR_ANCHOR = """    "Remove this offline copy? The original file stays on your device.": ["""
TR_NEW = """    "That file is empty, so there is nothing to copy.": ["\\u092f\\u0939 \\u095e\\u093e\\u0907\\u0932 \\u0916\\u093e\\u0932\\u0940 \\u0939\\u0948, \\u0915\\u0949\\u092a\\u0940 \\u0915\\u0930\\u0928\\u0947 \\u0915\\u094b \\u0915\\u0941\\u091b \\u0928\\u0939\\u0940\\u0902.", "\\u0a86 \\u0aab\\u0abe\\u0a87\\u0ab2 \\u0a96\\u0abe\\u0ab2\\u0ac0 \\u0a9b\\u0ac7, \\u0a95\\u0ac9\\u0aaa\\u0ac0 \\u0a95\\u0ab0\\u0ab5\\u0abe \\u0a95\\u0a82\\u0a88 \\u0aa8\\u0aa5\\u0ac0."],
    "Only audio and video files can be copied to the shelf.": ["\\u0938\\u093f\\u0930\\u094d\\u095e\\u0932 \\u0911\\u0921\\u093f\\u092f\\u094b \\u0914\\u0930 \\u0935\\u0940\\u0921\\u093f\\u092f\\u094b \\u095e\\u093e\\u0907\\u0932\\u0947\\u0902 \\u0939\\u0940 \\u0936\\u0947\\u0932\\u094d\\u095e \\u092e\\u0947\\u0902 \\u0915\\u0949\\u092a\\u0940 \\u0939\\u094b \\u0938\\u0915\\u0924\\u0940 \\u0939\\u0948\\u0902.", "\\u0aab\\u0a95\\u0acd\\u0aa4 \\u0a91\\u0aa1\\u0abf\\u0aaf\\u0acb \\u0a85\\u0aa8\\u0ac7 \\u0ab5\\u0ac0\\u0aa1\\u0abf\\u0aaf\\u0acb \\u0aab\\u0abe\\u0a87\\u0ab2\\u0acd\\u0ab8 \\u0a9c \\u0ab6\\u0ac7\\u0ab2\\u0acd\\u0aab\\u0aae\\u0abe\\u0a82 \\u0a95\\u0ac9\\u0aaa\\u0ac0 \\u0a95\\u0ab0\\u0ac0 \\u0ab6\\u0a95\\u0abe\\u0aaf \\u0a9b\\u0ac7."],
    "That file is {size} and one file can be at most 100 MB.": ["\\u092f\\u0939 \\u095e\\u093e\\u0907\\u0932 {size} \\u0939\\u0948 \\u0914\\u0930 \\u090f\\u0915 \\u095e\\u093e\\u0907\\u0932 \\u0905\\u0927\\u093f\\u0915\\u0924\\u092e 100 MB \\u0939\\u094b \\u0938\\u0915\\u0924\\u0940 \\u0939\\u0948.", "\\u0a86 \\u0aab\\u0abe\\u0a87\\u0ab2 {size} \\u0a9b\\u0ac7 \\u0a85\\u0aa8\\u0ac7 \\u0a8f\\u0a95 \\u0aab\\u0abe\\u0a87\\u0ab2 \\u0ab5\\u0aa7\\u0ac1\\u0aae\\u0abe\\u0a82 100 MB \\u0ab9\\u0acb\\u0a88 \\u0ab6\\u0a95\\u0ac7."],
    "The shelf holds {n} files at most and it already holds {have}.": ["\\u0936\\u0947\\u0932\\u094d\\u095e \\u092e\\u0947\\u0902 \\u0905\\u0927\\u093f\\u0915\\u0924\\u092e {n} \\u095e\\u093e\\u0907\\u0932\\u0947\\u0902 \\u0930\\u0939 \\u0938\\u0915\\u0924\\u0940 \\u0939\\u0948\\u0902 \\u0914\\u0930 \\u0907\\u0938\\u092e\\u0947\\u0902 \\u092a\\u0939\\u0932\\u0947 \\u0938\\u0947 {have} \\u0939\\u0948\\u0902.", "\\u0ab6\\u0ac7\\u0ab2\\u0acd\\u0aab\\u0aae\\u0abe\\u0a82 \\u0ab5\\u0aa7\\u0ac1\\u0aae\\u0abe\\u0a82 {n} \\u0aab\\u0abe\\u0a87\\u0ab2\\u0acd\\u0ab8 \\u0ab0\\u0ab9\\u0ac0 \\u0ab6\\u0a95\\u0ac7 \\u0a85\\u0aa8\\u0ac7 \\u0aa4\\u0ac7\\u0aae\\u0abe\\u0a82 \\u0aaa\\u0ab9\\u0ac7\\u0ab2\\u0abe\\u0a82\\u0aa5\\u0ac0 {have} \\u0a9b\\u0ac7."],
    "That file is {need} and the shelf has {free} free of its 250 MB.": ["\\u092f\\u0939 \\u095e\\u093e\\u0907\\u0932 {need} \\u0939\\u0948 \\u0914\\u0930 \\u0936\\u0947\\u0932\\u094d\\u095e \\u0915\\u0947 250 MB \\u092e\\u0947\\u0902 \\u0938\\u0947 {free} \\u0916\\u093e\\u0932\\u0940 \\u0939\\u0948.", "\\u0a86 \\u0aab\\u0abe\\u0a87\\u0ab2 {need} \\u0a9b\\u0ac7 \\u0a85\\u0aa8\\u0ac7 \\u0ab6\\u0ac7\\u0ab2\\u0acd\\u0aab\\u0aa8\\u0abe 250 MB \\u0aae\\u0abe\\u0a82\\u0aa5\\u0ac0 {free} \\u0a96\\u0abe\\u0ab2\\u0ac0 \\u0a9b\\u0ac7."],
    "Choose audio or video files within the shelf limits.": ["\u0936\u0947\u0932\u094d\u095e \u0915\u0940 \u0938\u0940\u092e\u093e \u0915\u0947 \u092d\u0940\u0924\u0930 \u0911\u0921\u093f\u092f\u094b \u092f\u093e \u0935\u0940\u0921\u093f\u092f\u094b \u095e\u093e\u0907\u0932\u0947\u0902 \u091a\u0941\u0928\u0947\u0902.", "\u0ab6\u0ac7\u0ab2\u0acd\u0aab\u0aa8\u0ac0 \u0aae\u0ab0\u0acd\u0aaf\u0abe\u0aa6\u0abe\u0aae\u0abe\u0a82 \u0ab0\u0ab9\u0ac7\u0aa4\u0ac0 \u0a93\u0aa1\u0abf\u0aaf\u0acb \u0a95\u0ac7 \u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb \u0aab\u0abe\u0a87\u0ab2\u0acb \u0aaa\u0ab8\u0a82\u0aa6 \u0a95\u0ab0\u0acb."],
    "Remove a copy and try again. Originals are unchanged.": ["\\u090f\\u0915 \\u0915\\u0949\\u092a\\u0940 \\u0939\\u091f\\u093e\\u0915\\u0930 \\u092b\\u093f\\u0930 \\u0915\\u094b\\u0936\\u093f\\u0936 \\u0915\\u0930\\u0947\\u0902. \\u092e\\u0942\\u0932 \\u095e\\u093e\\u0907\\u0932\\u0947\\u0902 \\u0928\\u0939\\u0940\\u0902 \\u092c\\u0926\\u0932\\u0940\\u0902.", "\\u0a8f\\u0a95 \\u0a95\\u0ac9\\u0aaa\\u0ac0 \\u0aa6\\u0ac2\\u0ab0 \\u0a95\\u0ab0\\u0ac0\\u0aa8\\u0ac7 \\u0aab\\u0ab0\\u0ac0 \\u0aaa\\u0acd\\u0ab0\\u0aaf\\u0aa4\\u0acd\\u0aa8 \\u0a95\\u0ab0\\u0acb. \\u0aae\\u0ac2\\u0ab3 \\u0aab\\u0abe\\u0a87\\u0ab2\\u0acd\\u0ab8 \\u0aac\\u0aa6\\u0ab2\\u0ac0 \\u0aa8\\u0aa5\\u0ac0."],
""" + TR_ANCHOR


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
    if 'var why437 = "";' in s:
        print('apply: already applied')
        return 0
    for name, anchor in (('save', OLD1), ('cap', OLD2), ('status', OLD3), ('tr', TR_ANCHOR)):
        if s.count(anchor) != 1:
            print('apply: the %s anchor appears %d times, expected 1' % (name, s.count(anchor)))
            return 2
    s = s.replace(OLD1, NEW1).replace(OLD2, NEW2).replace(OLD3, NEW3).replace(TR_ANCHOR, TR_NEW)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: the shelf names the limit it refused for')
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
