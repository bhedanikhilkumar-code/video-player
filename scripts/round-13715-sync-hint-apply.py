#!/usr/bin/env python3
"""Round 13715 (w9-notes): the lyrics card says why line sync needs a saved video."""
import base64, glob, io, os, subprocess

TEST_B64 = 'Ly8gUm91bmQgMTM3MTUgKHc5LW5vdGVzKTogYSBwZXJzb24gd2hvIHBhc3RlcyBseXJpY3MgaW50byB0aGVpciBvd24gZmlsZSBpcyB0b2xkIHdoeSB0aGUgU3luYyBsaW5lcyBjaGlwIGlzIGdyZXllZC4KLy8KLy8gTWVhc3VyZWQgb24gdGhlIGJhc2Ugd2l0aCBhIHJlYWwgY2xpcCBsb2FkZWQgdGhyb3VnaCAjbHBGaWxlICh0ZXN0cy9yb3VuZDU0OC12aWRlby1maXh0dXJlLmNqcyk6IGZvdXIgbGluZXMgcGFzdGVkIGludG8KLy8gdGhlIGx5cmljcyBib3ggc2F2ZWQgdW5kZXIgdGhlIGZpbGUncyBvd24ga2V5IHdpdGggdGhlIGNvdW50ZXIgcmVhZGluZyAiNDUgLyA0MDAwIiwgYW5kIHRoZSBTeW5jIGxpbmVzIGNoaXAgYmVzaWRlIHRoZW0KLy8gd2FzIGRpc2FibGVkIHdpdGggdGhlIGhpbnQgYmVzaWRlIGl0IGVtcHR5IC0gbm8gc2VudGVuY2UgYW55d2hlcmUgc2F5aW5nIHdoeS4gVGhlIHN5bmMgaXMga2V5ZWQgb24gYSBzYXZlZCB2aWRlbyBieQovLyBkZXNpZ24gKGl0IGRyaXZlcyB0aGUgdmlkZW8ncyBvd24gdGltZWxpbmUpOyB0aGUgY2FyZCBub3cgc2F5cyBzbyB3aGVyZSB0aGUgcGVyc29uIGlzIGxvb2tpbmcuCi8vCi8vIFdoYXQgdGhpcyBmaWxlIGRvZXMgbm90IGNvdmVyOiB0aGUgc3luYyBpdHNlbGYuIEl0IG5lZWRzIGEgc2F2ZWQgdmlkZW8gYW5kIGEgcGxheWVyIHRoYXQgcmVwb3J0cyBpdHMgcG9zaXRpb24sIGFuZCB0aGlzCi8vIGhhcm5lc3MgaGFzIHRoZSB0aW1lbGluZSAodGhlIGRldmljZSBmaXh0dXJlKSB3aXRob3V0IGEgbGlicmFyeSBpZCwgYW5kIHRoZSBsaWJyYXJ5IGlkICh0aGUgaWZyYW1lKSB3aXRob3V0IGEgdGltZWxpbmUuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB2aWRlbyA9IHJlcXVpcmUoJy4vcm91bmQ1NDgtdmlkZW8tZml4dHVyZS5janMnKTsKCnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290LCBlcnJvcnMgfSkgPT4gewogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICB0cnkgeyBzZXNzaW9uU3RvcmFnZS5jbGVhcigpOyB9IGNhdGNoIChlKSB7fQogICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwogICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nLCBsYW5nUGljazM2MDogdHJ1ZSwgbG93RnhIaW50ZWQ6IHRydWUgfSkpOwogIH0pOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLmxvY2F0b3IoJyNscEZpbGUnKS5zZXRJbnB1dEZpbGVzKHZpZGVvKCkpOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHsgY29uc3QgdiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdscFZpZGVvJyk7IHJldHVybiB2ICYmIHYucmVhZHlTdGF0ZSA+PSAyICYmIHYuZHVyYXRpb24gPiAwOyB9LCBudWxsLCB7IHRpbWVvdXQ6IDI1MDAwIH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjdGwtbHlyaWNzJyk7CiAgICBpZiAoYykgeyBjb25zdCBkID0gYy5jbG9zZXN0KCdkZXRhaWxzJyk7IGlmIChkKSBkLm9wZW4gPSB0cnVlOyBlbHNlIGMuY2xpY2soKTsgfQogIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNzAwKTsKICBjb25zdCBlbXB0eSA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gKHsKICAgIGhpbnQ6IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbHlyaWNzU3luY0hpbnQnKSB8fCB7fSkudGV4dENvbnRlbnQgfHwgJycsCiAgICBjaGlwOiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2x5cmljc1N5bmNCdG4nKSB8fCB7fSkuZGlzYWJsZWQsCiAgfSkpOwogIGFzc2VydC5lcXVhbChlbXB0eS5oaW50LCAnJywgJ3ByZW1pc2U6IHdpdGggbm8gd29yZHMgdGhlcmUgaXMgbm90aGluZyB0byBleHBsYWluOiAnICsgSlNPTi5zdHJpbmdpZnkoZW1wdHkuaGludCkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdseXJpY3NCb3gnKTsKICAgIGIudmFsdWUgPSAnZmlyc3QgbGluZVxuc2Vjb25kIGxpbmVcbnRoaXJkIGxpbmVcbmZvdXJ0aCBsaW5lJzsKICAgIGIuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2lucHV0JywgeyBidWJibGVzOiB0cnVlIH0pKTsKICB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAoewogICAgc3RvcmVkOiBPYmplY3Qua2V5cyhKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1seXJpY3MudjEnKSB8fCAne30nKSkubGVuZ3RoLAogICAgY2hpcDogKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdseXJpY3NTeW5jQnRuJykgfHwge30pLmRpc2FibGVkLAogICAgaGludDogKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdseXJpY3NTeW5jSGludCcpIHx8IHt9KS50ZXh0Q29udGVudCB8fCAnJywKICAgIGNvdW50OiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2x5cmljc0NvdW50JykgfHwge30pLnRleHRDb250ZW50LAogIH0pKTsKICBhc3NlcnQuZXF1YWwoYWZ0ZXIuc3RvcmVkLCAxLCAncHJlbWlzZTogdGhlIHdvcmRzIHNhdmVkIHVuZGVyIHRoZSBmaWxlXCdzIG93biBrZXk6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5lcXVhbChhZnRlci5jaGlwLCB0cnVlLCAndGhlIGNoaXAgaXMgc3RpbGwgZ3JleWVkIGZvciBhIGRldmljZSBmaWxlOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuY2hpcCkpOwogIGFzc2VydC5tYXRjaChhZnRlci5oaW50LCAvc2F2ZWQgdmlkZW8vaSwgJ3RoZSBoaW50IHNheXMgd2hhdCBzeW5jIG5lZWRzOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuaGludCkpOwogIGFzc2VydC5tYXRjaChhZnRlci5oaW50LCAvZmlsZSBmcm9tIHlvdXIgZGV2aWNlL2ksICdhbmQgbmFtZXMgd2hhdCB0aGlzIGlzOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuaGludCkpOwogIGFzc2VydC5kZWVwRXF1YWwoZXJyb3JzLmZpbHRlcigoZSkgPT4gIS9mYXZpY29ufG5ldDo6RVJSL2kudGVzdChTdHJpbmcoZSkpKSwgW10sICd0aGUgcGFnZSBsb2dnZWQgbm8gZXJyb3JzOiAnICsgSlNPTi5zdHJpbmdpZnkoZXJyb3JzLnNsaWNlKDAsIDMpKSk7CiAgY29uc29sZS5sb2coJ3JvdW5kMTM3MTU6IHRoZSBseXJpY3MgY2FyZCBzYXlzIHdoeSBsaW5lIHN5bmMgbmVlZHMgYSBzYXZlZCB2aWRlbyB3aGVuIHRoZSB3b3JkcyBiZWxvbmcgdG8gYSBkZXZpY2UgZmlsZScpOwp9KTsK'
G = 'tests/round13715-the-lyrics-card-says-why-sync-needs-a-saved-video.browser.cjs'
OLD = """      if (curId && lines) {
        if (lyrSyncValid(curId)) ht = T("Exact line sync: on - tap a line to jump to it.");
        else if (lyrSync[curId] && lyrSync[curId].length) ht = T("Lyrics changed - sync again for exact lines.");
        else ht = T("Even scroll - tap Sync lines for exact timing.");
      }
      syncHint.textContent = ht;"""
NEW = """      if (curId && lines) {
        if (lyrSyncValid(curId)) ht = T("Exact line sync: on - tap a line to jump to it.");
        else if (lyrSync[curId] && lyrSync[curId].length) ht = T("Lyrics changed - sync again for exact lines.");
        else ht = T("Even scroll - tap Sync lines for exact timing.");
      } else if (!curId && has) {
        /* Round 13715 (w9-notes): a file opened from this device keeps its own lyrics, but the sync chip beside them was
           disabled with an empty hint - measured: four lines pasted, counter "45 / 4000", chip disabled, hint "". */
        ht = T("Line sync needs a saved video. These lyrics belong to a file from your device.");
      }
      syncHint.textContent = ht;"""
ANCHOR = '  Object.assign(TR_MSG, {'
ROWS = ('  Object.assign(TR_MSG, {\n'
        '    "Line sync needs a saved video. These lyrics belong to a file from your device.": ["लाइन सिंक के लिए सेव किया वीडियो चाहिए। ये लिरिक्स आपके डिवाइस की फ़ाइल की हैं।", "લાઇન સિંક માટે સેવ કરેલ વીડિયો જોઈએ. આ લિરિક્સ તમારા ડિવાઇસની ફાઇલના છે."],\n'
        '')

def patch_bundle(path):
    s = io.open(path, encoding='utf-8').read()
    assert s.count(OLD) == 1, s.count(OLD)
    s = s.replace(OLD, NEW.replace('13715', '13715'))
    assert s.count(ANCHOR) >= 1, s.count(ANCHOR)
    s = s.replace(ANCHOR, ROWS, 1)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(s)

def write(path, text):
    d = os.path.dirname(path)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(text)

if __name__ == '__main__':
    old = subprocess.run(['git', 'ls-files', 'app-1.*.js'], capture_output=True, text=True).stdout.split()
    assert len(old) == 1, old
    patch_bundle(old[0])
    print('patched ' + old[0])
    write(G, base64.b64decode(TEST_B64).decode('utf-8'))
    print('applied ' + G)
    nums = 'rounds/NUMBERS.md'
    row = ('| 13715 | w9-notes | 2026-12-23 | Round 13715 (w9-notes): the lyrics card says why line sync needs a saved video |')
    text = io.open(nums, encoding='utf-8').read() if os.path.exists(nums) else ''
    if '| 13715 |' not in text:
        if text and not text.endswith('\n'):
            text += '\n'
        io.open(nums, 'w', encoding='utf-8', newline='\n').write(text + row + '\n')
        print('recorded 13715 in ' + nums)
