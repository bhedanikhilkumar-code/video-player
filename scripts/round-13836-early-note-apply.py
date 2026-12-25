#!/usr/bin/env python3
# Round 13836 (w11): a note raised before the note channel exists is held, not dropped.
import glob, hashlib, os, subprocess, sys

TOP = '''/* Round 13836 (w11): the app's one message function is window.toast, and until this file has been parsed far enough to
   assign it - about 1.9 s after document start, measured - a caller that raises a note gets nothing at all: no queue, no
   error a person sees, the note simply never exists. That is the same shape as an empty catch, because the caller
   believes it told someone. This holds the words until the real function is in place; the assignment below flushes them
   in order, so a note raised inside that window is late rather than lost. */
(function () {
  if (typeof window.toast === "function") return;
  var early13836 = [];
  window.__vpEarlyNotes13836 = early13836;
  window.toast = function (msg, ms, opts) { if (msg) early13836.push([msg, ms, opts]); };
})();
'''

ANCHOR = """    toastPlain(msg, ms, opts);
  };"""

FLUSH = ANCHOR + """
  /* Round 13836 (w11): the notes raised before this line ran are painted now, in the order they were raised. */
  try {
    var earlyFlush13836 = window.__vpEarlyNotes13836;
    if (earlyFlush13836 && earlyFlush13836.length) {
      for (var ei13836 = 0; ei13836 < earlyFlush13836.length; ei13836++) toast.apply(null, earlyFlush13836[ei13836]);
      earlyFlush13836.length = 0;
    }
  } catch (e13836) {}"""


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
    app1 = named or (sorted(glob.glob('app-1.*.js')) or [''])[0]
    if not app1:
        print('apply: no app-1 bundle in the tree')
        return 3
    s = open(app1, encoding='utf8').read()
    INLINE = ('<head>\n<script>/* Round 13836 (w11): the note channel does not exist until app-1 has been parsed far '
              'enough to assign it - about 1.9 s after document start, measured. A note raised before then was lost, not '
              'queued, which is an empty catch with extra steps. This holds the words from the first moment the document '
              'parses; app-1 flushes them in order when the real function is in place. */\n'
              '(function(){if(typeof window.toast==="function")return;var e=[];window.__vpEarlyNotes13836=e;'
              'window.toast=function(m,ms,o){if(m)e.push([m,ms,o]);};})();\n</script>')
    html_now = open('index.html', encoding='utf8').read()
    if '__vpEarlyNotes13836' not in html_now:
        if '<head>\n' not in html_now:
            print('apply: index.html has no <head> line to put the early note script after')
            return 7
        open('index.html', 'w', encoding='utf8').write(html_now.replace('<head>\n', '<head>\n' + INLINE, 1))
        print('apply: the early note buffer is inline in index.html')
    if 'early13836' in s:
        print('apply: the bundle is already applied')
        return 0
    if s.count(ANCHOR) != 1:
        print('apply: the toast assignment anchor appears %d times, expected 1' % s.count(ANCHOR))
        return 2
    s = TOP + s.replace(ANCHOR, FLUSH, 1)
    open(app1, 'w', encoding='utf8').write(s)
    print('apply: an early note is held until the channel exists')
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
    return 0


if __name__ == '__main__':
    sys.exit(main())
