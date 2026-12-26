#!/usr/bin/env python3
# 14070 (w11): the queue is कतार in Hindi - fifteen rows that name it say क्यू while Gujarati says કતાર in the same row.
# क्यू stays wherever it means a cue; only these fifteen queue strings change.
# Prep rule (main, 23:14): assert the target in the file before changing it, and refuse if it is not there.
import base64, glob, hashlib, os, subprocess, sys

GUARD_B64 = "LyogUk9VTkRNQVJLICh3MTEpOiB0aGUgcXVldWUgaXMg4KSV4KSk4KS+4KSwIGluIEhpbmRpLCBhbmQgZmlmdGVlbiByb3dzIHRoYXQgbmFtZSBpdCBzYXkg4KSV4KWN4KSv4KWCLgogICBUaGUgYXBwIHNheXMg4KSV4KSk4KS+4KSwIGluIDQ5NSByb3dzIGFuZCBHdWphcmF0aSBzYXlzIOCqleCqpOCqvuCqsCBpbiA1MDUsIGJ1dCBmaWZ0ZWVuIEhpbmRpIHJvd3MgdGhhdCBuYW1lIHRoZSBxdWV1ZSB0cmFuc2xpdGVyYXRlIGl0IGFzCiAgIOCkleCljeCkr+ClgiB3aGlsZSB0aGUgR3VqYXJhdGkgaW4gdGhlIHNhbWUgcm93IHNheXMg4KqV4Kqk4Kq+4KqwOiAiUXVldWUgc29ydCIgcmVhZCDgpJXgpY3gpK/gpYIg4KSV4KS+IOCkleCljeCksOCkriwgIlNraXBwaW5nIHRvIHRoZSBuZXh0IHF1ZXVlZCBsaW5rIG5vdy4iCiAgIHJlYWQg4KSF4KSX4KSy4KWAIOCkleCljeCkr+ClgiDgpLLgpL/gpILgpJUg4KSF4KSsIOCkluClgeCksuClh+Ckl+ClgC4gQSBwZXJzb24gc3dpdGNoaW5nIGxhbmd1YWdlIHNlZXMgdGhlIHF1ZXVlIGNoYW5nZSBuYW1lLgogICDgpJXgpY3gpK/gpYIgaXMgdGhlIHJpZ2h0IHdvcmQgZm9yIGEgQ1VFLCBhbmQgc2l4dGVlbiBjdWUga2V5cyB1c2UgaXQgY29ycmVjdGx5LCBzbyB0aGUgZ3VhcmQgc2VwYXJhdGVzIHRoZSB0d28gY29uY2VwdHM6IGEga2V5IHRoYXQKICAgc2F5cyBxdWV1ZSwgYW5kIG5vdCBjdWUsIG11c3Qgbm90IHVzZSDgpJXgpY3gpK/gpYIuICovCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7Cgpwcm9jZXNzLmNoZGlyKHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpKTsKCmNvbnN0IEtZVSA9ICfgpJXgpY3gpK/gpYInOyAvLyDgpJXgpY3gpK/gpYIKCmZ1bmN0aW9uIHJvd3NTYXlpbmdLeXUoc3JjKSB7CiAgY29uc3QgYmFkID0gW107CiAgZm9yIChjb25zdCBtIG9mIHNyYy5tYXRjaEFsbCgvIigoPzpbXiJcXF18XFwuKSopIjpccypcWyIoKD86W14iXFxdfFxcLikqKSIsXHMqIigoPzpbXiJcXF18XFwuKSopIlxdL2cpKSB7CiAgICBjb25zdCBrZXkgPSBtWzFdLCBoaSA9IFN0cmluZyhtWzJdIHx8ICcnKTsKICAgIGlmICghL3F1ZXVlL2kudGVzdChrZXkpKSBjb250aW51ZTsKICAgIGlmICgvXGJjdWVcYi9pLnRlc3Qoa2V5KSkgY29udGludWU7ICAvLyBhIGN1ZSBpcyBhIGRpZmZlcmVudCB0aGluZyBhbmQg4KSV4KWN4KSv4KWCIGlzIGl0cyB3b3JkCiAgICBpZiAoaGkuaW5kZXhPZihLWVUpID49IDApIGJhZC5wdXNoKGtleS5zbGljZSgwLCA2MCkgKyAnIC0+ICcgKyBoaS5zbGljZSgwLCA2MCkpOwogIH0KICByZXR1cm4gYmFkOwp9CgovLyBmaXh0dXJlOiBhIHF1ZXVlIHJvdyB0aGF0IHNheXMg4KSV4KWN4KSv4KWCIG11c3QgYmUgcmVwb3J0ZWQsIHRoZSBmaXhlZCByb3cgbXVzdCBub3QgYmUsIGFuZCBhIGN1ZSByb3cgaXMgbGVmdCBhbG9uZQpjb25zdCBGSVhUVVJFID0gJyJRdWV1ZSBzb3J0IjogWyLgpJXgpY3gpK/gpYIg4KSV4KS+IOCkleCljeCksOCkriIsICLgqpXgq43gqq/gq4Lgqqjgq4sg4KqV4KuN4Kqw4KquIl0sJzsKYXNzZXJ0LmVxdWFsKHJvd3NTYXlpbmdLeXUoRklYVFVSRSkubGVuZ3RoLCAxLCAnYSBxdWV1ZSByb3cgdGhhdCBzYXlzIOCkleCljeCkr+ClgiBpcyByZXBvcnRlZCcpOwpjb25zdCBGSVhFRCA9ICciUXVldWUgc29ydCI6IFsi4KSV4KSk4KS+4KSwIOCkleCkviDgpJXgpY3gpLDgpK4iLCAi4KqV4Kqk4Kq+4Kqw4Kqo4KuLIOCqleCrjeCqsOCqriJdLCc7CmFzc2VydC5kZWVwRXF1YWwocm93c1NheWluZ0t5dShGSVhFRCksIFtdLCAndGhlIHNhbWUgcm93IHdpdGgg4KSV4KSk4KS+4KSwIHBhc3NlcycpOwpjb25zdCBDVUUgPSAnIkFkZCBhIGN1ZSBmaXJzdC4iOiBbIuCkquCkueCksuClhyDgpI/gpJUg4KSV4KWN4KSv4KWCIOCknOCli+CkoeCkvOClh+Ckgi4iLCAi4Kqq4Kq54KuH4Kqy4Kq+IOCqj+CqlSDgqpXgq43gqq/gq4Ig4KqJ4Kqu4KuH4Kqw4KuLLiJdLCc7CmFzc2VydC5kZWVwRXF1YWwocm93c1NheWluZ0t5dShDVUUpLCBbXSwgJ2EgY3VlIHJvdyBrZWVwcyBpdHMg4KSV4KWN4KSv4KWCJyk7Cgpjb25zdCBzcmMgPSByZXF1aXJlKCcuL3BhZ2Utc291cmNlLmNqcycpKCk7CmNvbnN0IGJhZCA9IHJvd3NTYXlpbmdLeXUoc3JjKTsKYXNzZXJ0LmRlZXBFcXVhbChiYWQsIFtdLCAnYSByb3cgdGhhdCBuYW1lcyB0aGUgcXVldWUgc2F5cyDgpJXgpY3gpK/gpYIgLSB0aGUgYXBwIGNhbGxzIGl0IOCkleCkpOCkvuCksCBpbiA0OTUgcm93cywgc28gdXNlIOCkleCkpOCkvuCksCcpOwpjb25zb2xlLmxvZygnUk9VTkRNQVJLOiBldmVyeSByb3cgdGhhdCBuYW1lcyB0aGUgcXVldWUgc2F5cyDgpJXgpKTgpL7gpLAgaW4gSGluZGkgLSAwIHJvd3Mgc2F5IOCkleCljeCkr+ClgicpOwo="
GUARD = 'tests/round14070-queue-one-word.test.cjs'
PAIRS = [["यह कार्ड तब दिखता है जब लौटने के लिए कुछ हो - क्यू में कोई वीडियो या आधा देखा हुआ वीडियो.", "यह कार्ड तब दिखता है जब लौटने के लिए कुछ हो - कतार में कोई वीडियो या आधा देखा हुआ वीडियो."], ["क्यू का क्रम", "कतार का क्रम"], ["क्यू क्रम की दिशा", "कतार क्रम की दिशा"], ["क्यू मोड", "कतार मोड"], ["इस क्यू की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. दूसरी लिंक चुनें या मीडिया कतार की रिकवरी इस्तेमाल करें.", "इस कतार की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. दूसरी लिंक चुनें या मीडिया कतार की रिकवरी इस्तेमाल करें."], ["इस क्यू की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. दूसरी लिंक चुनें.", "इस कतार की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. दूसरी लिंक चुनें."], ["इस क्यू की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. दूसरी लिंक जोड़ें.", "इस कतार की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. दूसरी लिंक जोड़ें."], ["इस क्यू की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. यह कतार की आखिरी लिंक थी; पिछली लिंक चुनें.", "इस कतार की लिंक से अभी तक कोई मीडिया नहीं आया. होस्ट धीमा हो सकता है या इसे रोक रहा हो सकता है. यह कतार की आखिरी लिंक थी; पिछली लिंक चुनें."], ["यह क्यू की लिंक नहीं चल सकी. दूसरी लिंक चुनें या मीडिया कतार की रिकवरी इस्तेमाल करें.", "यह कतार की लिंक नहीं चल सकी. दूसरी लिंक चुनें या मीडिया कतार की रिकवरी इस्तेमाल करें."], ["यह क्यू की लिंक नहीं चल सकी. दूसरी लिंक चुनें.", "यह कतार की लिंक नहीं चल सकी. दूसरी लिंक चुनें."], ["यह क्यू की लिंक नहीं चल सकी. यह कतार की आखिरी लिंक थी; पिछली लिंक चुनें.", "यह कतार की लिंक नहीं चल सकी. यह कतार की आखिरी लिंक थी; पिछली लिंक चुनें."], ["यह क्यू की लिंक नहीं चल सकी. दूसरी लिंक जोड़ें या मीडिया कतार की रिकवरी इस्तेमाल करें.", "यह कतार की लिंक नहीं चल सकी. दूसरी लिंक जोड़ें या मीडिया कतार की रिकवरी इस्तेमाल करें."], ["यह क्यू की लिंक नहीं चल सकी. दूसरी लिंक जोड़ें.", "यह कतार की लिंक नहीं चल सकी. दूसरी लिंक जोड़ें."], ["अगली क्यू लिंक {n} सेकंड में खुलेगी.", "अगली कतार लिंक {n} सेकंड में खुलेगी."], ["अगली क्यू लिंक अब खुलेगी.", "अगली कतार लिंक अब खुलेगी."]]


def main():
    guard = base64.b64decode(GUARD_B64).decode('utf8')
    if '\u0915\u094d\u092f\u0942' not in guard and 'क्यू' not in guard:
        print('apply: the guard payload does not carry the word this round is about')
        return 2
    open(GUARD, 'w', encoding='utf8').write(guard)
    print('apply: wrote ' + GUARD)

    html = open('index.html', encoding='utf8').read()
    bundles = [c for c in sorted(glob.glob('app-*.js')) if c in html]
    hit = None
    for name in bundles:
        b = open(name, encoding='utf8').read()
        n = sum(b.count(old) for old, _ in PAIRS)
        print('apply: ' + name + ' holds ' + str(n) + ' of the 15 rows this round rewrites')
        if n:
            if hit:
                print('apply: REFUSED - the rows are split across bundles')
                return 3
            hit = name
    if not hit:
        print('apply: REFUSED - none of the bundles named by index.html holds the rows')
        return 3
    b = open(hit, encoding='utf8').read()
    for old, new in PAIRS:
        c = b.count(old)
        if c != 1:
            print('apply: REFUSED - expected exactly one occurrence of ' + old[:44] + ', found ' + str(c))
            return 5
        b = b.replace(old, new)
    open(hit, 'w', encoding='utf8').write(b)
    data = open(hit, 'rb').read()
    newname = 'app-' + hit.split('.')[0].split('-')[1] + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    if newname != hit:
        os.rename(hit, newname)
        html = open('index.html', encoding='utf8').read()
        if hit not in html:
            print('apply: index.html does not name ' + hit)
            return 6
        open('index.html', 'w', encoding='utf8').write(html.replace(hit, newname))
        r = subprocess.run(['sh', 'scripts/check-bundles.sh', '--write'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: manifest rewrite failed: ' + (r.stderr or r.stdout).strip())
            return 7
        r = subprocess.run(['sh', 'scripts/check-bundles.sh'], capture_output=True, text=True)
        if r.returncode != 0:
            print('apply: bundles do not check out: ' + (r.stdout + r.stderr).strip())
            return 8
        print('apply: relinked ' + hit + ' -> ' + newname)
    print('apply: fifteen queue rows now say \u0915\u0924\u093e\u0930 in Hindi')
    return 0


if __name__ == '__main__':
    sys.exit(main())
