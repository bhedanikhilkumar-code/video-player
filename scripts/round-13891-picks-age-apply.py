#!/usr/bin/env python3
"""Round 13891 (w9-notes): the picks card's Parked reason reads the clock again."""
import base64, io, os, re, subprocess

N = '13891'
GUARD = 'tests/round13891-the-picks-reason-reads-the-clock.browser.cjs'
GUARD_B64 = 'Ly8gUm91bmQgMTM4OTEgKHc5LW5vdGVzKTogdGhlIHBpY2tzIGNhcmQncyAiUGFya2VkIE4gZGF5cyBhZ28iIHJlYXNvbiByZWFkcyB0aGUgY2xvY2sgYWdhaW4uCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSBiYXNlIHdpdGggdGhlIGRldmljZSBjbG9jayBtb3ZlZCB3aGlsZSB0aGUgcGFnZSBzdGF5ZWQgb3BlbjogdHdvIHZpZGVvcyBwYXJrZWQgZml2ZSBhbmQgdGhyZWUgZGF5cyBhZ28KLy8gcmVhZCAiUGFya2VkIDUgZGF5cyBhZ28iIGFuZCAiUGFya2VkIDMgZGF5cyBhZ28iLCBhbmQgdHdlbnR5LXNpeCBob3VycyBsYXRlciwgd2l0aCB0aGUgdGFiIGhpZGRlbiBhbmQgc2hvd24gYWdhaW4sIHRoZXkKLy8gc3RpbGwgcmVhZCB0aGUgc2FtZS4gVGhlIHJlYXNvbiBpcyB3cml0dGVuIHdoZW4gdGhlIGNhcmQgaXMgcGFpbnRlZCBhbmQgbm90aGluZyByZXBhaW50cyBpdCAtIHRoZSBzYW1lIHNoYXBlIGFzIHRoZSBhZ2UKLy8gc2VudGVuY2VzIGluIHJvdW5kcyAxMzc2MywgMTM4NDYgYW5kIDEzNzk2LCBvbiBhIGNhcmQgbm9uZSBvZiB0aGVtIGNvdmVyZWQuCi8vCi8vIFRoZSBjYXJkIHJlYnVpbGRzIGl0cyBsaXN0IHdoZW4gaXQgaXMgb3BlbmVkLCBzbyB0aGlzIG9ubHkgYml0ZXMgYSB0YWIgbGVmdCBvcGVuOyB0aGUgdGljayBub3cgcmV3cml0ZXMgdGhlIHJlYXNvbiBpbgovLyBwbGFjZSwgc28gbm90aGluZyBtb3ZlcyB1bmRlciBhIGZpbmdlci4KLy8KLy8gV2hhdCB0aGlzIGZpbGUgZG9lcyBub3QgY292ZXI6IHRoZSBvdGhlciB0d28gcmVhc29ucyAoIlJhdGVkIE4gc3RhcnMsIG5vdCBwbGF5ZWQgbGF0ZWx5IiBhbmQgIllvdSBzdGFydGVkIHRoaXMgYnV0IG5ldmVyCi8vIGZpbmlzaGVkIikgY2Fycnkgbm8gY2xvY2sgLSB0aGV5IGFyZSBmaXhlZCBwaHJhc2VzIC0gYW5kIHRoZSBsaXN0IGl0c2VsZiBpcyBzdGlsbCByZWJ1aWx0IG9uIG9wZW4sIHdoaWNoIGlzIHRoZSBjYXJkJ3MKLy8gb3duIGRlc2lnbiByYXRoZXIgdGhhbiBhIHN0YWxlbmVzcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CgpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5hZGRJbml0U2NyaXB0KCgpID0+IHsKICAgIHdpbmRvdy5fX29mZiA9IDA7CiAgICBjb25zdCBSZWFsRGF0ZSA9IERhdGUsIFJlYWxOb3cgPSBSZWFsRGF0ZS5ub3cuYmluZChSZWFsRGF0ZSk7CiAgICBmdW5jdGlvbiBGYWtlRGF0ZSgpIHsKICAgICAgaWYgKGFyZ3VtZW50cy5sZW5ndGggPT09IDApIHJldHVybiBuZXcgUmVhbERhdGUoUmVhbE5vdygpICsgd2luZG93Ll9fb2ZmKTsKICAgICAgcmV0dXJuIG5ldyAoRnVuY3Rpb24ucHJvdG90eXBlLmJpbmQuYXBwbHkoUmVhbERhdGUsIFtudWxsXS5jb25jYXQoQXJyYXkucHJvdG90eXBlLnNsaWNlLmNhbGwoYXJndW1lbnRzKSkpKSgpOwogICAgfQogICAgRmFrZURhdGUubm93ID0gKCkgPT4gUmVhbE5vdygpICsgd2luZG93Ll9fb2ZmOwogICAgRmFrZURhdGUucGFyc2UgPSBSZWFsRGF0ZS5wYXJzZTsgRmFrZURhdGUuVVRDID0gUmVhbERhdGUuVVRDOyBGYWtlRGF0ZS5wcm90b3R5cGUgPSBSZWFsRGF0ZS5wcm90b3R5cGU7CiAgICB3aW5kb3cuRGF0ZSA9IEZha2VEYXRlOwogICAgd2luZG93Ll9fYWR2YW5jZSA9IChtcykgPT4geyB3aW5kb3cuX19vZmYgKz0gbXM7IH07CiAgICB3aW5kb3cuX19oaWRlID0gKGgpID0+IHsKICAgICAgT2JqZWN0LmRlZmluZVByb3BlcnR5KGRvY3VtZW50LCAnaGlkZGVuJywgeyBjb25maWd1cmFibGU6IHRydWUsIGdldDogKCkgPT4gaCB9KTsKICAgICAgT2JqZWN0LmRlZmluZVByb3BlcnR5KGRvY3VtZW50LCAndmlzaWJpbGl0eVN0YXRlJywgeyBjb25maWd1cmFibGU6IHRydWUsIGdldDogKCkgPT4gKGggPyAnaGlkZGVuJyA6ICd2aXNpYmxlJykgfSk7CiAgICAgIGRvY3VtZW50LmRpc3BhdGNoRXZlbnQobmV3IEV2ZW50KCd2aXNpYmlsaXR5Y2hhbmdlJykpOwogICAgfTsKICB9KTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IERBWSA9IDg2NDAwMDAwLCBub3cgPSBEYXRlLm5vdygpOwogICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBKU09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIGxhbmdQaWNrMzYwOiB0cnVlLCBsb3dGeEhpbnRlZDogdHJ1ZSB9KSk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFtdLCBmYXZzOiBbXSwgaGlzdDogW10sCiAgICAgIGxhdGVyOiBbeyBpZDogJ2FhYWFhYWFhYWExJywgdGl0bGU6ICdQYXJrZWQgb25lJywgdHM6IG5vdyAtIDMgKiBEQVkgfSwKICAgICAgICAgICAgICB7IGlkOiAnYmJiYmJiYmJiYjInLCB0aXRsZTogJ1BhcmtlZCB0d28nLCB0czogbm93IC0gNSAqIERBWSB9XSB9KSk7CiAgfSk7CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdkZXRhaWxzJykuZm9yRWFjaChkID0+IHsgZC5vcGVuID0gdHJ1ZTsgfSk7IH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgY29uc3QgcmVhZCA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgZWxzID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjcGtMaXN0IC5way13JykpOwogICAgcmV0dXJuIHsgcmVhc29uczogZWxzLm1hcChlID0+IChlLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkpLCBtYXJrZWQ6IGVscy5maWx0ZXIoZSA9PiAhIWUuZGF0YXNldC5wa3RzMTM4OTEpLmxlbmd0aCB9OwogIH0pOwogIGNvbnN0IGZpcnN0ID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5lcXVhbChmaXJzdC5yZWFzb25zLmxlbmd0aCwgMiwgJ3ByZW1pc2U6IHRoZSBwaWNrcyBjYXJkIGxpc3RzIGJvdGggcGFya2VkIHZpZGVvczogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0KSk7CiAgYXNzZXJ0Lm1hdGNoKGZpcnN0LnJlYXNvbnMuam9pbignIHwgJyksIC9QYXJrZWQgNSBkYXlzIGFnby8sICdwcmVtaXNlOiB0aGUgb2xkZXIgb25lIHNheXMgZml2ZSBkYXlzOiAnICsgSlNPTi5zdHJpbmdpZnkoZmlyc3QucmVhc29ucykpOwogIGFzc2VydC5tYXRjaChmaXJzdC5yZWFzb25zLmpvaW4oJyB8ICcpLCAvUGFya2VkIDMgZGF5cyBhZ28vLCAncHJlbWlzZTogdGhlIG5ld2VyIG9uZSBzYXlzIHRocmVlOiAnICsgSlNPTi5zdHJpbmdpZnkoZmlyc3QucmVhc29ucykpOwogIGFzc2VydC5lcXVhbChmaXJzdC5tYXJrZWQsIDIsICdwcmVtaXNlOiBlYWNoIHBhcmtlZCByZWFzb24gY2FycmllcyB0aGUgcGFya2VkIHRpbWUgaXQgaXMgcmVidWlsdCBmcm9tOiAnICsgSlNPTi5zdHJpbmdpZnkoZmlyc3QpKTsKCiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX19oaWRlKHRydWUpKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2FkdmFuY2UoMjYgKiAzNjAwMDAwKSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9faGlkZShmYWxzZSkpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CiAgY29uc3QgYWZ0ZXIgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0Lm1hdGNoKGFmdGVyLnJlYXNvbnMuam9pbignIHwgJyksIC9QYXJrZWQgNiBkYXlzIGFnby8sICd0d2VudHktc2l4IGhvdXJzIG9uLCB0aGUgb2xkZXIgb25lIGNvdW50cyBzaXggZGF5czogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyLnJlYXNvbnMpKTsKICBhc3NlcnQubWF0Y2goYWZ0ZXIucmVhc29ucy5qb2luKCcgfCAnKSwgL1BhcmtlZCA0IGRheXMgYWdvLywgJ2FuZCB0aGUgbmV3ZXIgb25lIGNvdW50cyBmb3VyOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIucmVhc29ucykpOwogIGFzc2VydC5lcXVhbChhZnRlci5tYXJrZWQsIDIsICdhbmQgdGhleSBhcmUgdGhlIHNhbWUgcm93cywgcmV3cml0dGVuIHJhdGhlciB0aGFuIHJlYnVpbHQ6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwp9KS50aGVuKCgpID0+IHByb2Nlc3MuZXhpdCgwKSwgKGUpID0+IHsgY29uc29sZS5lcnJvcihlICYmIGUuc3RhY2sgfHwgZSk7IHByb2Nlc3MuZXhpdCgxKTsgfSk7Cg=='
SECTION_B64 = 'IyMgUm91bmQgMTM4OTEgKHc5KTogdGhlIHBpY2tzIGNhcmQncyAiUGFya2VkIE4gZGF5cyBhZ28iIHJlYXNvbiByZWFkcyB0aGUgY2xvY2sgYWdhaW4KCk1lYXN1cmVkIG9uIHRoZSBiYXNlIHdpdGggdGhlIGRldmljZSBjbG9jayBtb3ZlZCB3aGlsZSB0aGUgcGFnZSBzdGF5ZWQgb3BlbjogdHdvIHZpZGVvcyBwYXJrZWQgZml2ZSBhbmQgdGhyZWUgZGF5cyBhZ28KcmVhZCAiUGFya2VkIDUgZGF5cyBhZ28iIGFuZCAiUGFya2VkIDMgZGF5cyBhZ28iLCBhbmQgdHdlbnR5LXNpeCBob3VycyBsYXRlciwgYWZ0ZXIgdGhlIHRhYiB3YXMgaGlkZGVuIGFuZCBzaG93biBhZ2FpbiwKdGhleSByZWFkIGV4YWN0bHkgdGhlIHNhbWUuIFRoZSByZWFzb24gaXMgd3JpdHRlbiB3aGVuIHRoZSBjYXJkIGlzIHBhaW50ZWQgYW5kIG5vdGhpbmcgcmVwYWludHMgaXQgLSB0aGUgc2FtZSBzaGFwZSBhcyB0aGUKYWdlIHNlbnRlbmNlcyBpbiAxMzc2MywgMTM4NDYgYW5kIDEzNzk2LCBvbiBhIGNhcmQgbm9uZSBvZiB0aGVtIGNvdmVyZWQuCgpUaGUgY2FyZCByZWJ1aWxkcyBpdHMgbGlzdCB3aGVuIGl0IGlzIG9wZW5lZCwgc28gdGhpcyBvbmx5IGJpdGVzIGEgdGFiIGxlZnQgb3Blbi4gVGhlIHRpY2sgcmV3cml0ZXMgdGhlIHJlYXNvbiBpbiBwbGFjZQpub3c6IGVhY2ggcGFya2VkIHJlYXNvbiBjYXJyaWVzIHRoZSBwYXJrZWQgdGltZSBpbiBgZGF0YS1wa3RzMTM4OTFgIGFuZCBhIHBhaW50ZXIgb24gdGhlIDEzNzYzIHJlZ2lzdHJ5IHJlYnVpbGRzIHRoZQpzZW50ZW5jZSBmcm9tIGl0LCBzbyBubyByb3cgbW92ZXMgdW5kZXIgYSBmaW5nZXIuIEd1YXJkOgpgcm91bmQxMzg5MS10aGUtcGlja3MtcmVhc29uLXJlYWRzLXRoZS1jbG9jay5icm93c2VyLmNqc2AgLSB0d28gcGFya2VkIHJvd3MsICI1IGRheXMiIGFuZCAiMyBkYXlzIiwgaGlkZSB0aGUgdGFiLCBtb3ZlCnRoZSBjbG9jayB0d2VudHktc2l4IGhvdXJzLCBzaG93IGl0LCByZWFkICI2IGRheXMiIGFuZCAiNCBkYXlzIiBvbiB0aGUgc2FtZSByb3dzLiBSZWQtZmlyc3Q6IHdpdGggdGhlIHJlZ2lzdHJ5IHB1c2gKcmVtb3ZlZCB0aGV5IHN0YXllZCBhdCBmaXZlIGFuZCB0aHJlZS4KCk5vdCBjb3ZlcmVkLCBzYWlkIHJhdGhlciB0aGFuIGltcGxpZWQ6IHRoZSBvdGhlciB0d28gcmVhc29ucyAoIlJhdGVkIE4gc3RhcnMsIG5vdCBwbGF5ZWQgbGF0ZWx5IiwgIllvdSBzdGFydGVkIHRoaXMgYnV0Cm5ldmVyIGZpbmlzaGVkIikgY2Fycnkgbm8gY2xvY2sgLSB0aGV5IGFyZSBmaXhlZCBwaHJhc2VzIC0gYW5kIHRoZSBsaXN0IGlzIHN0aWxsIHJlYnVpbHQgd2hlbiB0aGUgY2FyZCBpcyBvcGVuZWQsIHdoaWNoIGlzCnRoZSBjYXJkJ3Mgb3duIGRlc2lnbiByYXRoZXIgdGhhbiBhIHN0YWxlbmVzcy4K'

OLD_ADD = "function add(id,title,reason){if(out.length>=5||seen[id]||inq[id])return;seen[id]=1;out.push({id:id,title:title||titleFor(id)||id,reason:reason});}"
NEW_ADD = "function add(id,title,reason,ts){if(out.length>=5||seen[id]||inq[id])return;seen[id]=1;out.push({id:id,title:title||titleFor(id)||id,reason:reason,ts:ts});}"

OLD_CALL = "add(x.id,x.title,d<0?vpDayDate8777(x.ts):d===0?T('Parked today'):d===1?T('Parked yesterday'):T('Parked {n} days ago').replace('{n}',d));"
NEW_CALL = "add(x.id,x.title,d<0?vpDayDate8777(x.ts):d===0?T('Parked today'):d===1?T('Parked yesterday'):T('Parked {n} days ago').replace('{n}',d),x.ts);"

OLD_ROW = "var w=document.createElement('div');w.className='pk-w';w.textContent=x.reason;r.appendChild(w);"
NEW_ROW = ("var w=document.createElement('div');w.className='pk-w';w.textContent=x.reason;\n"
           "      if(x.ts)w.dataset.pkts13891=x.ts;   // Round 13891 (w9-notes): the reason keeps the parked time it is rebuilt from\n"
           "      r.appendChild(w);")

ANCHOR = "  function paint(){card.querySelector('summary').textContent=T('Picks for now');"

PAINTER = (
 '  // Round 13891 (w9-notes): "Parked 5 days ago" was written when the card was painted and never again, so a tab left\n'
 '  // open kept yesterday\'s reason. It rides the 13763 registry: the sentence is rebuilt from the parked time on each\n'
 '  // tick, in place, so no row moves under a finger.\n'
 '  function pkAges13891(){\n'
 '    var els=document.querySelectorAll(\'[data-pkts13891]\');\n'
 '    for(var i=0;i<els.length;i++){\n'
 '      var ts=Number(els[i].dataset.pkts13891); if(!ts) continue;\n'
 '      var d=vpDayDiff8777(ts);\n'
 '      var t=d<0?vpDayDate8777(ts):d===0?T(\'Parked today\'):d===1?T(\'Parked yesterday\'):T(\'Parked {n} days ago\').replace(\'{n}\',d);\n'
 '      if(els[i].textContent!==t) els[i].textContent=t;\n'
 '    }\n'
 '  }\n'
 '  if(window.__vpAgePaint13763)window.__vpAgePaint13763.push(pkAges13891);\n')


def write(path, text):
    d = os.path.dirname(path)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)


def read(path):
    return io.open(path, encoding='utf-8').read()


def rows_sum(idx):
    total = 0
    for line in idx.splitlines():
        m = re.match(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', line)
        if m:
            total += int(m.group(1))
    return total


if __name__ == '__main__':
    write(GUARD, base64.b64decode(GUARD_B64).decode('utf-8'))
    tracked = subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split()
    assert len(tracked) == 1, tracked
    old = tracked[0]
    for f in sorted(os.listdir('.')):
        if f.startswith('app-1.') and f.endswith('.js') and f != old:
            os.remove(f)
    s = read(old)
    for o, nw in ((OLD_ADD, NEW_ADD), (OLD_CALL, NEW_CALL), (OLD_ROW, NEW_ROW)):
        assert s.count(o) == 1, (o[:70], s.count(o))
        s = s.replace(o, nw, 1)
    assert s.count(ANCHOR) == 1, s.count(ANCHOR)
    s = s.replace(ANCHOR, PAINTER + ANCHOR, 1)
    write(old, s)
    subprocess.check_call(['node', 'scripts/vp-relink.cjs', old], stdout=subprocess.DEVNULL)

    note = read('docs/lane-notes/moments-notes-lyrics.md')
    if '## Round %s (w9)' % N not in note:
        if not note.endswith('\n'):
            note += '\n'
        write('docs/lane-notes/moments-notes-lyrics.md', note + base64.b64decode(SECTION_B64).decode('utf-8'))

    idx = read('docs/lane-notes.md')
    idx = idx.replace('moments-notes-lyrics.md) | 117 |', 'moments-notes-lyrics.md) | 118 |', 1)
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % rows_sum(idx), idx, count=1)
    write('docs/lane-notes.md', idx)

    nums = 'rounds/NUMBERS.md'
    rows = read(nums)
    row = '| %s | w9-notes | 2026-12-24 | Round %s (w9): the picks reason reads the clock |' % (N, N)
    if '| %s |' % N not in rows:
        if not rows.endswith('\n'):
            rows += '\n'
        write(nums, rows + row + '\n')
    print('applied round %s onto %s' % (N, old))
