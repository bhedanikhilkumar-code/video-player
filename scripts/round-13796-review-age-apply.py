#!/usr/bin/env python3
"""Round 13796 (w9-notes): the review row's in-N-days reads the clock again."""
import base64, io, os, subprocess

GUARD = 'tests/round13796-the-review-row-counts-days-from-the-clock.browser.cjs'
GUARD_B64 = 'Ly8gUm91bmQgMTM3OTYgKHc5LW5vdGVzKTogdGhlIHJldmlldyByb3cncyAiaW4gTiBkYXlzIiByZWFkcyB0aGUgY2xvY2sgYWdhaW4gd2hlbiB0aGUgdGFiIGNvbWVzIGJhY2suCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSBiYXNlIHdpdGggdGhlIGRldmljZSBjbG9jayBtb3ZlZCB3aGlsZSB0aGUgcGFnZSBzdGF5ZWQgb3BlbjogYSByZXZpZXcgcm93IHNlZWRlZCB0aHJlZSBkYXlzIG91dCByZWFkCi8vICJSZXZpZXcgMiBvZiA1IC0gaW4gMyBkYXlzIiBhbmQgc3RpbGwgcmVhZCAiaW4gMyBkYXlzIiB0d2VudHktc2l4IGhvdXJzIGxhdGVyLCBiZWNhdXNlIHRoZSBjb3VudCB3YXMgd3JpdHRlbiB3aGVuIHRoZQovLyByb3cgd2FzIGJ1aWx0IGFuZCBub3RoaW5nIHJlcGFpbnRlZCBpdC4gSXQgcmlkZXMgdGhlIGFnZSByZWdpc3RyeSBmcm9tIHJvdW5kIDEzNzYzIG5vdzogYSBtaW51dGUgdGljayBmb3IgYSB0YWIgdGhhdAovLyBzdGF5cyBvcGVuLCBhbmQgYSByZXBhaW50IHdoZW4gdGhlIHRhYiBjb21lcyBiYWNrLgovLwovLyBXaGF0IHRoaXMgZmlsZSBkb2VzIG5vdCBjb3ZlcjogYSByb3cgdGhhdCBiZWNvbWVzIGR1ZSB3aGlsZSB0aGUgcGFnZSBpcyBvcGVuIChpdCB3b3VsZCBoYXZlIHRvIG1vdmUgZnJvbSAiQ29taW5nIHVwIiB0bwovLyAiRHVlIG5vdyIsIHdoaWNoIGlzIGEgbGlzdCByZWJ1aWxkIHJhdGhlciB0aGFuIGEgdGV4dCByZXdyaXRlIC0gaXRzIG93biByb3VuZCBpZiBpdCBtYXR0ZXJzKSwgYW5kIGEgcmVhbCBiYWNrZ3JvdW5kZWQKLy8gYnJvd3NlcjogdGhlIHZpc2liaWxpdHkgZmxhZyBhbmQgdGhlIGV2ZW50IGFyZSBmaXJlZCBieSB0aGUgdGVzdC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IElEID0gJ2RRdzR3OVdnWGNRJzsKCnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLmFkZEluaXRTY3JpcHQoKCkgPT4gewogICAgd2luZG93Ll9fb2ZmID0gMDsKICAgIGNvbnN0IFJlYWxEYXRlID0gRGF0ZSwgUmVhbE5vdyA9IFJlYWxEYXRlLm5vdy5iaW5kKFJlYWxEYXRlKTsKICAgIGZ1bmN0aW9uIEZha2VEYXRlKCkgewogICAgICBpZiAoYXJndW1lbnRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG5ldyBSZWFsRGF0ZShSZWFsTm93KCkgKyB3aW5kb3cuX19vZmYpOwogICAgICByZXR1cm4gbmV3IChGdW5jdGlvbi5wcm90b3R5cGUuYmluZC5hcHBseShSZWFsRGF0ZSwgW251bGxdLmNvbmNhdChBcnJheS5wcm90b3R5cGUuc2xpY2UuY2FsbChhcmd1bWVudHMpKSkpKCk7CiAgICB9CiAgICBGYWtlRGF0ZS5ub3cgPSAoKSA9PiBSZWFsTm93KCkgKyB3aW5kb3cuX19vZmY7CiAgICBGYWtlRGF0ZS5wYXJzZSA9IFJlYWxEYXRlLnBhcnNlOyBGYWtlRGF0ZS5VVEMgPSBSZWFsRGF0ZS5VVEM7IEZha2VEYXRlLnByb3RvdHlwZSA9IFJlYWxEYXRlLnByb3RvdHlwZTsKICAgIHdpbmRvdy5EYXRlID0gRmFrZURhdGU7CiAgICB3aW5kb3cuX19hZHZhbmNlID0gKG1zKSA9PiB7IHdpbmRvdy5fX29mZiArPSBtczsgfTsKICAgIHdpbmRvdy5fX2hpZGUgPSAoaCkgPT4gewogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkoZG9jdW1lbnQsICdoaWRkZW4nLCB7IGNvbmZpZ3VyYWJsZTogdHJ1ZSwgZ2V0OiAoKSA9PiBoIH0pOwogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkoZG9jdW1lbnQsICd2aXNpYmlsaXR5U3RhdGUnLCB7IGNvbmZpZ3VyYWJsZTogdHJ1ZSwgZ2V0OiAoKSA9PiAoaCA/ICdoaWRkZW4nIDogJ3Zpc2libGUnKSB9KTsKICAgICAgZG9jdW1lbnQuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ3Zpc2liaWxpdHljaGFuZ2UnKSk7CiAgICB9OwogIH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgREFZID0gODY0MDAwMDAsIG5vdyA9IERhdGUubm93KCk7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1yZXZpZXcudjEnLCBKU09OLnN0cmluZ2lmeSh7IGRRdzR3OVdnWGNROiB7IHQ6ICdmaXh0dXJlJywgczogMSwgZDogbm93ICsgMyAqIERBWSB9IH0pKTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2RldGFpbHMnKS5mb3JFYWNoKGQgPT4geyBkLm9wZW4gPSB0cnVlOyB9KTsgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBlbCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJy5ydi1tJyk7CiAgICByZXR1cm4geyB0ZXh0OiBlbCA/IChlbC50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDogbnVsbCwgbWFya2VkOiBlbCA/ICEhZWwuZGF0YXNldC5ydmlkMTM3OTYgOiBudWxsIH07CiAgfSk7CiAgY29uc3QgZmlyc3QgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0Lm9rKGZpcnN0LnRleHQsICdwcmVtaXNlOiBhIHJldmlldyByb3cgaXMgb24gc2NyZWVuOiAnICsgSlNPTi5zdHJpbmdpZnkoZmlyc3QpKTsKICBhc3NlcnQubWF0Y2goZmlyc3QudGV4dCwgL2luIDMgZGF5cy8sICdwcmVtaXNlOiBhIHJldmlldyB0aHJlZSBkYXlzIG91dCByZWFkcyB0aHJlZSBkYXlzOiAnICsgSlNPTi5zdHJpbmdpZnkoZmlyc3QudGV4dCkpOwogIGFzc2VydC5lcXVhbChmaXJzdC5tYXJrZWQsIHRydWUsICdwcmVtaXNlOiB0aGUgcm93IGNhcnJpZXMgdGhlIGlkIGl0cyBjb3VudCBpcyByZWJ1aWx0IGZyb206ICcgKyBKU09OLnN0cmluZ2lmeShmaXJzdCkpOwoKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2hpZGUodHJ1ZSkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fYWR2YW5jZSgyNiAqIDYwICogNjAgKiAxMDAwKSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9faGlkZShmYWxzZSkpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgY29uc3QgYWZ0ZXIgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0Lm1hdGNoKGFmdGVyLnRleHQsIC9pbiAyIGRheXMvLCAndHdlbnR5LXNpeCBob3VycyBvbiwgdGhlIHJvdyBjb3VudHMgdHdvIGRheXM6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlci50ZXh0KSk7CiAgYXNzZXJ0LmVxdWFsKGFmdGVyLm1hcmtlZCwgdHJ1ZSwgJ2FuZCBpdCBpcyB0aGUgc2FtZSByb3csIHJld3JpdHRlbiByYXRoZXIgdGhhbiByZWJ1aWx0OiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIpKTsKfSkudGhlbigoKSA9PiBwcm9jZXNzLmV4aXQoMCksIChlKSA9PiB7IGNvbnNvbGUuZXJyb3IoZSAmJiBlLnN0YWNrIHx8IGUpOyBwcm9jZXNzLmV4aXQoMSk7IH0pOwo='
SECTION_B64 = 'IyMgUm91bmQgMTM3OTYgKHc5KTogdGhlIHJldmlldyByb3cncyAiaW4gTiBkYXlzIiByZWFkcyB0aGUgY2xvY2sgYWdhaW4KClRoZSBmaXJzdCBvZiB0aGUgdGhyZWUgc2VudGVuY2VzIDEzNzYzIGxlZnQgb3V0LiBNZWFzdXJlZCBvbiB0aGUgYmFzZSB3aXRoIHRoZSBkZXZpY2UgY2xvY2sgbW92ZWQgd2hpbGUgdGhlIHBhZ2Ugc3RheWVkCm9wZW46IGEgcmV2aWV3IHNlZWRlZCB0aHJlZSBkYXlzIG91dCByZWFkICJSZXZpZXcgMiBvZiA1IC0gaW4gMyBkYXlzIiBhbmQgc3RpbGwgcmVhZCAiaW4gMyBkYXlzIiB0d2VudHktc2l4IGhvdXJzIGxhdGVyLApiZWNhdXNlIHRoZSBjb3VudCB3YXMgd3JpdHRlbiB3aGVuIHRoZSByb3cgd2FzIGJ1aWx0IGFuZCBub3RoaW5nIHJlcGFpbnRlZCBpdC4KCkl0IHJpZGVzIHRoZSAxMzc2MyByZWdpc3RyeSBub3c6IHRoZSByb3cga2VlcHMgaXRzIGlkIGluIGBkYXRhLXJ2aWQxMzc5NmAgKG9ubHkgdGhlICJDb21pbmcgdXAiIHJvd3MsIHdoaWNoIGNhcnJ5IGEKY291bnQpLCBhbmQgYSBwYWludGVyIHJlYnVpbGRzIHRoZSB0ZXh0IGZyb20gYHJ2W2lkXWAgb24gdGhlIG1pbnV0ZSB0aWNrIGFuZCB3aGVuIHRoZSB0YWIgY29tZXMgYmFjay4gVGV4dCBpcyByZXdyaXR0ZW4gaW4KcGxhY2UsIHNvIHRoZSByb3cgZG9lcyBub3QgbW92ZSB1bmRlciBhIGZpbmdlci4gR3VhcmQ6IGByb3VuZDEzNzk2LXRoZS1yZXZpZXctcm93LWNvdW50cy1kYXlzLWZyb20tdGhlLWNsb2NrLmJyb3dzZXIuY2pzYAotIHNlZWQgdGhyZWUgZGF5cyBvdXQsIHJlYWQgImluIDMgZGF5cyIsIGhpZGUgdGhlIHRhYiwgbW92ZSB0aGUgY2xvY2sgdHdlbnR5LXNpeCBob3Vycywgc2hvdyBpdCwgcmVhZCAiaW4gMiBkYXlzIiBvbiB0aGUKc2FtZSByb3cuIFJlZC1maXJzdDogd2l0aCB0aGUgcmVnaXN0cnkgcHVzaCByZW1vdmVkIGl0IHN0YXllZCBhdCAiaW4gMyBkYXlzIi4KCk5vdCBjb3ZlcmVkLCBzYWlkIHJhdGhlciB0aGFuIGltcGxpZWQ6IGEgcm93IHRoYXQgYmVjb21lcyBkdWUgd2hpbGUgdGhlIHBhZ2UgaXMgb3BlbiBoYXMgdG8gbW92ZSBmcm9tICJDb21pbmcgdXAiIHRvICJEdWUKbm93Iiwgd2hpY2ggaXMgYSBsaXN0IHJlYnVpbGQgcmF0aGVyIHRoYW4gYSB0ZXh0IHJld3JpdGUgLSBpdHMgb3duIHJvdW5kIGlmIGl0IG1hdHRlcnM7IGFuZCB0aGUgaGlkZGVuLXRhYiBjYXNlIGlzIGEgcHJveHksCnNpbmNlIHRoZSB0ZXN0IGZpcmVzIHRoZSB2aXNpYmlsaXR5IGZsYWcgYW5kIGV2ZW50IGl0c2VsZi4KClN0aWxsIHRvIGRvIGZyb20gdGhhdCBsaXN0OiB0aGUgV2F0Y2ggbGF0ZXIgcm93cycgIkFkZGVkIC4uLiIgYWdlIGFuZCB0aGUgYmluIHJvdydzICJ0b2RheSIgcGx1cyBpdHMgIk4gZGF5cyBsZWZ0IiwgYm90aCBpbgp0aGUgMTM3NjMgc2hhcGUsIHdpdGggdGhlIGRheXMtbGVmdCBudW1iZXIgbmFtZWQgaW4gdGhhdCByb3VuZCdzIGJvZHkgYXMgaXRzIG93biBjbG9jay1kZXJpdmVkIHNlbnRlbmNlLgo='
OLD_ROW = "    var m=document.createElement('span');m.className='rv-m';m.textContent=T('Review {n} of 5').replace('{n}',e.s+1)+(due?'':' · '+(daysTo(e.d)===1?T('in 1 day'):T('in {n} days').replace('{n}',daysTo(e.d))));r.appendChild(m);"
NEW_ROW = '    var m=document.createElement(\'span\');m.className=\'rv-m\';m.textContent=T(\'Review {n} of 5\').replace(\'{n}\',e.s+1)+(due?\'\':\' · \'+(daysTo(e.d)===1?T(\'in 1 day\'):T(\'in {n} days\').replace(\'{n}\',daysTo(e.d))));\n    if(!due)m.dataset.rvid13796=id;   // Round 13796 (w9-notes): the row keeps its id so its "in N days" can be rebuilt\n    r.appendChild(m);'
ANCHOR = "  function paint(){card.querySelector('summary').textContent=T('Review reminders');"
PAINTER = '  // Round 13796 (w9-notes): "in 3 days" was written when the row was built and never again, so a tab left open\n  // overnight kept yesterday\'s count. It rides the age registry from round 13763 now: a minute tick and a repaint\n  // when the tab comes back, text rewritten in place so the row does not move under a finger.\n  function rvAges13796(){\n    var els=document.querySelectorAll(\'[data-rvid13796]\');\n    for(var i=0;i<els.length;i++){var id=els[i].dataset.rvid13796,e=rv[id];if(!e||typeof e.d!==\'number\')continue;\n      var t=T(\'Review {n} of 5\').replace(\'{n}\',e.s+1)+\' · \'+(daysTo(e.d)===1?T(\'in 1 day\'):T(\'in {n} days\').replace(\'{n}\',daysTo(e.d)));\n      if(els[i].textContent!==t)els[i].textContent=t;}\n  }\n  if(window.__vpAgePaint13763)window.__vpAgePaint13763.push(rvAges13796);\n'


def write(path, text):
    d = os.path.dirname(path)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)


def read(path):
    return io.open(path, encoding='utf-8').read()


if __name__ == '__main__':
    write(GUARD, base64.b64decode(GUARD_B64).decode('utf-8'))
    tracked = subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split()
    assert len(tracked) == 1, tracked
    old = tracked[0]
    for f in sorted(os.listdir('.')):
        if f.startswith('app-1.') and f.endswith('.js') and f != old:
            os.remove(f)
    s = read(old)
    assert s.count(OLD_ROW) == 1, s.count(OLD_ROW)
    s = s.replace(OLD_ROW, NEW_ROW, 1)
    assert s.count(ANCHOR) == 1, s.count(ANCHOR)
    s = s.replace(ANCHOR, PAINTER + ANCHOR, 1)
    write(old, s)
    subprocess.check_call(['node', 'scripts/vp-relink.cjs', old], stdout=subprocess.DEVNULL)
    note = read('docs/lane-notes/moments-notes-lyrics.md')
    if '## Round 13796 (w9)' not in note:
        if not note.endswith('\n'):
            note += '\n'
        write('docs/lane-notes/moments-notes-lyrics.md', note + base64.b64decode(SECTION_B64).decode('utf-8'))
    idx = read('docs/lane-notes.md')
    if 'moments-notes-lyrics.md) | 113 |' in idx:
        write('docs/lane-notes.md', idx.replace('moments-notes-lyrics.md) | 113 |', 'moments-notes-lyrics.md) | 114 |', 1))
    nums = 'rounds/NUMBERS.md'
    rows = read(nums)
    row = '| 13796 | w9-notes | 2026-12-24 | Round 13796 (w9): the review row counts days from the clock |'
    if '| 13796 |' not in rows:
        if not rows.endswith('\n'):
            rows += '\n'
        write(nums, rows + row + '\n')
    print('applied round 13796 onto ' + old)
