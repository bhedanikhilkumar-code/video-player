#!/usr/bin/env python3
"""Round 13862 (w9-notes): the review card says a refused write instead of leaving its old claim standing."""
import base64, io, os, re, subprocess

N = '13862'
GUARD = 'tests/round13862-the-review-card-says-a-refused-write.browser.cjs'
GUARD_B64 = 'Ly8gUm91bmQgMTM4NjIgKHc5LW5vdGVzKTogdGhlIHJldmlldyBjYXJkIHNheXMgYSByZWZ1c2VkIHdyaXRlIGluc3RlYWQgb2YgbGVhdmluZyBpdHMgb2xkIGNsYWltIHN0YW5kaW5nLgovLwovLyBSb3VuZCA5MzMwIHRhdWdodCBib3RoIHNlbnRlbmNlcyB0byBhc2sgdGhlIHN0b3JlIGJlZm9yZSB0aGV5IHNwZWFrOiBhIHJlZnVzZWQgd3JpdGUgcHV0cyB0aGUgcm93IGJhY2sgYW5kIHRoZSBzZW50ZW5jZQovLyBzdGF5cyBxdWlldC4gV2hhdCBpdCBkaWQgbm90IGRvIGlzIHRha2UgYmFjayB0aGUgc2VudGVuY2UgYWxyZWFkeSBvbiB0aGUgY2FyZC4gU28gdGhlIHNlcXVlbmNlIGEgcGVyc29uIGFjdHVhbGx5IG1lZXRzCi8vIHdhczogcHJlc3MgIlJldmlld2VkIiBhbmQgdGhlIHdyaXRlIGxhbmRzLCAiTmV4dCByZXZpZXcgaW4gNyBkYXlzLiIgYXBwZWFyczsgYSB3ZWVrIGxhdGVyIHRoZSByb3cgaXMgZHVlIGFnYWluLCBwcmVzcwovLyAiUmV2aWV3ZWQiIGFuZCB0aGUgZGV2aWNlIHJlZnVzZXMgdGhlIHdyaXRlIC0gdGhlIHJvdyBjb3JyZWN0bHkgZ29lcyBiYWNrIHRvIHRoZSBzdGVwIHRoZSBzdG9yZSBob2xkcywgYW5kIHRoZSBsaW5lCi8vIGJlc2lkZSBpdCBzdGlsbCBzYXlzICJOZXh0IHJldmlldyBpbiA3IGRheXMuIiB3aGlsZSB0aGUgcm93IHNpdHMgZHVlLiBUaGUgY2xhaW0gb3V0bGl2ZXMgdGhlIHN0YXRlIGl0IGRlc2NyaWJlZC4KLy8KLy8gVGhpcyBkcml2ZXMgYm90aCBoYWx2ZXM6IGEgcmVmdXNlZCBhZGQgYW5kIGEgcmVmdXNlZCBzdGVwLCBlYWNoIGJlc2lkZSBhIHN1Y2Nlc3NmdWwgb25lLCBhbmQgaXQgcmVxdWlyZXMgdGhlIGNhcmQgdG8KLy8gc2F5IHdoYXQgaGFwcGVuZWQgKGluIHRoZSBzZW50ZW5jZSB0aGUgYXBwIGFscmVhZHkgdXNlcyBmb3IgYSByZWZ1c2VkIHdyaXRlKSByYXRoZXIgdGhhbiB0byBrZWVwIHRoZSBvbGQgY2xhaW0uCi8vCi8vIFdoYXQgdGhpcyBmaWxlIGRvZXMgbm90IGNvdmVyOiBhIHJlZnVzZWQgd3JpdGUgb24gdGhlIHNlcmllcy1maW5pc2hpbmcgcHJlc3MgKHNhbWUgZWRpdCwgbm90IGRyaXZlbiBoZXJlKSwgYW5kIGEgcmVhbAovLyBmdWxsIGRldmljZTogdGhlIHJlZnVzYWwgaXMgYSBTdG9yYWdlLnNldEl0ZW0gdGhhdCB0aHJvd3MsIHdoaWNoIGlzIHRoZSBzaGFwZSBhIGZ1bGwgZGV2aWNlIHRha2VzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLmFkZEluaXRTY3JpcHQoKCkgPT4gewogICAgd2luZG93Ll9fb2ZmID0gMDsKICAgIGNvbnN0IFJlYWxEYXRlID0gRGF0ZSwgUmVhbE5vdyA9IFJlYWxEYXRlLm5vdy5iaW5kKFJlYWxEYXRlKTsKICAgIGZ1bmN0aW9uIEZha2VEYXRlKCkgewogICAgICBpZiAoYXJndW1lbnRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG5ldyBSZWFsRGF0ZShSZWFsTm93KCkgKyB3aW5kb3cuX19vZmYpOwogICAgICByZXR1cm4gbmV3IChGdW5jdGlvbi5wcm90b3R5cGUuYmluZC5hcHBseShSZWFsRGF0ZSwgW251bGxdLmNvbmNhdChBcnJheS5wcm90b3R5cGUuc2xpY2UuY2FsbChhcmd1bWVudHMpKSkpKCk7CiAgICB9CiAgICBGYWtlRGF0ZS5ub3cgPSAoKSA9PiBSZWFsTm93KCkgKyB3aW5kb3cuX19vZmY7CiAgICBGYWtlRGF0ZS5wYXJzZSA9IFJlYWxEYXRlLnBhcnNlOyBGYWtlRGF0ZS5VVEMgPSBSZWFsRGF0ZS5VVEM7IEZha2VEYXRlLnByb3RvdHlwZSA9IFJlYWxEYXRlLnByb3RvdHlwZTsKICAgIHdpbmRvdy5EYXRlID0gRmFrZURhdGU7CiAgICB3aW5kb3cuX19hZHZhbmNlID0gKG1zKSA9PiB7IHdpbmRvdy5fX29mZiArPSBtczsgfTsKICAgIHdpbmRvdy5fX2hpZGUgPSAoaCkgPT4gewogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkoZG9jdW1lbnQsICdoaWRkZW4nLCB7IGNvbmZpZ3VyYWJsZTogdHJ1ZSwgZ2V0OiAoKSA9PiBoIH0pOwogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkoZG9jdW1lbnQsICd2aXNpYmlsaXR5U3RhdGUnLCB7IGNvbmZpZ3VyYWJsZTogdHJ1ZSwgZ2V0OiAoKSA9PiAoaCA/ICdoaWRkZW4nIDogJ3Zpc2libGUnKSB9KTsKICAgICAgZG9jdW1lbnQuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ3Zpc2liaWxpdHljaGFuZ2UnKSk7CiAgICB9OwogICAgd2luZG93Ll9fcmVhbFNldEl0ZW0gPSBTdG9yYWdlLnByb3RvdHlwZS5zZXRJdGVtOwogICAgd2luZG93Ll9fYnJlYWtXcml0ZXMgPSAoKSA9PiB7IFN0b3JhZ2UucHJvdG90eXBlLnNldEl0ZW0gPSBmdW5jdGlvbiAoKSB7IHRocm93IG5ldyBET01FeGNlcHRpb24oJ3F1b3RhJywgJ1F1b3RhRXhjZWVkZWRFcnJvcicpOyB9OyB9OwogICAgd2luZG93Ll9fbWVuZFdyaXRlcyA9ICgpID0+IHsgU3RvcmFnZS5wcm90b3R5cGUuc2V0SXRlbSA9IHdpbmRvdy5fX3JlYWxTZXRJdGVtOyB9OwogIH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgREFZID0gODY0MDAwMDAsIG5vdyA9IERhdGUubm93KCk7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTogW10sIGZhdnM6IFtdLCBoaXN0OiBbXSwgbGF0ZXI6IFt7IGlkOiAnYmJiYmJiYmJiYjInLCB0aXRsZTogJ1BpY2sgbWUnLCB0czogbm93IH1dIH0pKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1yZXZpZXcudjEnLCBKU09OLnN0cmluZ2lmeSh7IGFhYWFhYWFhYWExOiB7IHQ6ICdGaXh0dXJlJywgczogMSwgZDogbm93IC0gNTAwMCB9IH0pKTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2RldGFpbHMnKS5mb3JFYWNoKGQgPT4geyBkLm9wZW4gPSB0cnVlOyB9KTsgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMzAwKTsKICBjb25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBtc2cgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncnZNc2cnKTsKICAgIGNvbnN0IHJvdyA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNydkR1ZSAucnYtcm93Jyk7CiAgICBsZXQgc3RvcmVkID0gbnVsbDsgdHJ5IHsgc3RvcmVkID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtcmV2aWV3LnYxJykgfHwgJ251bGwnKTsgfSBjYXRjaCAoZSkge30KICAgIHJldHVybiB7IG1zZzogbXNnID8gKG1zZy50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDogbnVsbCwgcm93OiByb3cgPyAocm93LnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgOiBudWxsLCBzdG9yZWQ6IHN0b3JlZCB9OwogIH0pOwogIGNvbnN0IGNsaWNrUmV2aWV3ZWQgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGIgPSBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNydkR1ZSBidXR0b24nKSkuZmluZCh4ID0+ICh4LnRleHRDb250ZW50IHx8ICcnKS5pbmRleE9mKCdSZXZpZXdlZCcpID49IDApOwogICAgaWYgKGIpIGIuY2xpY2soKTsKICAgIHJldHVybiAhIWI7CiAgfSk7CgogIGNvbnN0IHN0YXJ0ID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5vayhzdGFydC5yb3cgJiYgL1JldmlldyAyIG9mIDUvLnRlc3Qoc3RhcnQucm93KSwgJ3ByZW1pc2U6IHRoZSBzZWVkZWQgcmV2aWV3IGlzIGR1ZSBhbmQgb24gc2NyZWVuOiAnICsgSlNPTi5zdHJpbmdpZnkoc3RhcnQpKTsKCiAgLy8gMS4gQSByZWZ1c2VkIGFkZDogdGhlIGNhcmQgbXVzdCBub3QgbGVhdmUgYW4gb2xkZXIgY2xhaW0gc3RhbmRpbmcsIGFuZCB0aGUgdmlkZW8gbXVzdCBub3QgYmUgaW4gdGhlIHN0b3JlLgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fYnJlYWtXcml0ZXMoKSk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IHMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncnZQaWNrJyk7IGlmIChzKSBzLnZhbHVlID0gJ2JiYmJiYmJiYmIyJzsgfSk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IGIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncnZBZGQnKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGNvbnN0IHJlZnVzZWRBZGQgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0Lm9rKCEocmVmdXNlZEFkZC5zdG9yZWQgJiYgcmVmdXNlZEFkZC5zdG9yZWQuYmJiYmJiYmJiYjIpLCAndGhlIHJlZnVzZWQgYWRkIGlzIG5vdCBpbiB0aGUgc3RvcmU6ICcgKyBKU09OLnN0cmluZ2lmeShyZWZ1c2VkQWRkLnN0b3JlZCkpOwogIGFzc2VydC5tYXRjaChyZWZ1c2VkQWRkLm1zZyB8fCAnJywgL0NvdWxkIG5vdCBzYXZlLywgJ2FuZCB0aGUgY2FyZCBzYXlzIHRoZSB3cml0ZSB3YXMgcmVmdXNlZDogJyArIEpTT04uc3RyaW5naWZ5KHJlZnVzZWRBZGQubXNnKSk7CgogIC8vIDIuIEEgc3RlcCB0aGF0IGxhbmRzOiB0aGUgc2VudGVuY2Ugc3BlYWtzLCBhbmQgdGhlIHJvdyBsZWF2ZXMgIkR1ZSBub3ciLgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fbWVuZFdyaXRlcygpKTsKICBhc3NlcnQuZXF1YWwoYXdhaXQgY2xpY2tSZXZpZXdlZCgpLCB0cnVlLCAncHJlbWlzZTogdGhlIGR1ZSByb3cgaGFzIGEgUmV2aWV3ZWQgYnV0dG9uJyk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGNvbnN0IHN0ZXBwZWQgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0LmVxdWFsKHN0ZXBwZWQuc3RvcmVkLmFhYWFhYWFhYWExLnMsIDIsICd0aGUgc3RlcCBsYW5kZWQgaW4gdGhlIHN0b3JlOiAnICsgSlNPTi5zdHJpbmdpZnkoc3RlcHBlZC5zdG9yZWQpKTsKICBhc3NlcnQubWF0Y2goc3RlcHBlZC5tc2cgfHwgJycsIC9OZXh0IHJldmlldyBpbiA3IGRheXMvLCAnYW5kIHRoZSBjYXJkIGNsYWltcyB0aGUgbmV4dCByZXZpZXcgaXQganVzdCBib29rZWQ6ICcgKyBKU09OLnN0cmluZ2lmeShzdGVwcGVkLm1zZykpOwoKICAvLyAzLiBBIHdlZWsgb24sIHRoZSByb3cgaXMgZHVlIGFnYWluOyB0aGlzIHRpbWUgdGhlIHdyaXRlIGlzIHJlZnVzZWQgYW5kIHRoZSBvbGQgY2xhaW0gbXVzdCBub3Qgc3Vydml2ZS4KICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2hpZGUodHJ1ZSkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fYWR2YW5jZSg4ICogODY0MDAwMDApKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX19oaWRlKGZhbHNlKSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMzAwKTsKICBjb25zdCBhZ2FpbiA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQub2soYWdhaW4ucm93ICYmIC9SZXZpZXcgMyBvZiA1Ly50ZXN0KGFnYWluLnJvdyksICdwcmVtaXNlOiBhIHdlZWsgb24gdGhlIHJvdyBpcyBkdWUgYWdhaW46ICcgKyBKU09OLnN0cmluZ2lmeShhZ2FpbikpOwoKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2JyZWFrV3JpdGVzKCkpOwogIGFzc2VydC5lcXVhbChhd2FpdCBjbGlja1Jldmlld2VkKCksIHRydWUsICdwcmVtaXNlOiB0aGUgZHVlIHJvdyBoYXMgYSBSZXZpZXdlZCBidXR0b24nKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDcwMCk7CiAgY29uc3QgcmVmdXNlZCA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZXF1YWwocmVmdXNlZC5zdG9yZWQuYWFhYWFhYWFhYTEucywgMiwgJ3RoZSByZWZ1c2VkIHN0ZXAgZGlkIG5vdCBtb3ZlIHRoZSBzdG9yZTogJyArIEpTT04uc3RyaW5naWZ5KHJlZnVzZWQuc3RvcmVkKSk7CiAgYXNzZXJ0Lm9rKHJlZnVzZWQucm93ICYmIC9SZXZpZXcgMyBvZiA1Ly50ZXN0KHJlZnVzZWQucm93KSwgJ2FuZCB0aGUgcm93IGlzIHN0aWxsIHRoZSBvbmUgdGhlIHN0b3JlIGhvbGRzOiAnICsgSlNPTi5zdHJpbmdpZnkocmVmdXNlZC5yb3cpKTsKICBhc3NlcnQuZG9lc05vdE1hdGNoKHJlZnVzZWQubXNnIHx8ICcnLCAvTmV4dCByZXZpZXcgaW4vLCAndGhlIG9sZCBjbGFpbSBpcyBub3QgbGVmdCBzdGFuZGluZzogJyArIEpTT04uc3RyaW5naWZ5KHJlZnVzZWQubXNnKSk7CiAgYXNzZXJ0Lm1hdGNoKHJlZnVzZWQubXNnIHx8ICcnLCAvQ291bGQgbm90IHNhdmUvLCAndGhlIGNhcmQgc2F5cyB0aGUgd3JpdGUgd2FzIHJlZnVzZWQ6ICcgKyBKU09OLnN0cmluZ2lmeShyZWZ1c2VkLm1zZykpOwp9KS50aGVuKCgpID0+IHByb2Nlc3MuZXhpdCgwKSwgKGUpID0+IHsgY29uc29sZS5lcnJvcihlICYmIGUuc3RhY2sgfHwgZSk7IHByb2Nlc3MuZXhpdCgxKTsgfSk7Cg=='
SECTION_B64 = 'IyMgUm91bmQgMTM4NjIgKHc5KTogdGhlIHJldmlldyBjYXJkIHNheXMgYSByZWZ1c2VkIHdyaXRlIGluc3RlYWQgb2YgbGVhdmluZyBpdHMgb2xkIGNsYWltIHN0YW5kaW5nCgpSb3VuZCA5MzMwIHRhdWdodCBib3RoIHJldmlldyBzZW50ZW5jZXMgdG8gYXNrIHRoZSBzdG9yZSBiZWZvcmUgdGhleSBzcGVhaywgYW5kIHRoYXQgaGFsZiBob2xkczogYSByZWZ1c2VkIHdyaXRlIHB1dHMKdGhlIHJvdyBiYWNrIHRvIHRoZSBzdGVwIHRoZSBkZXZpY2UgaG9sZHMuIFdoYXQgaXQgZGlkIG5vdCBkbyBpcyB0YWtlIGJhY2sgdGhlIHNlbnRlbmNlIGFscmVhZHkgb24gdGhlIGNhcmQuIFNvIHRoZQpzZXF1ZW5jZSBhIHBlcnNvbiBtZWV0cyBpczogcHJlc3MgIlJldmlld2VkIiwgdGhlIHdyaXRlIGxhbmRzLCAiTmV4dCByZXZpZXcgaW4gNyBkYXlzLiIgYXBwZWFyczsgYSB3ZWVrIGxhdGVyIHRoZSByb3cgaXMKZHVlIGFnYWluLCBwcmVzcyAiUmV2aWV3ZWQiIGFuZCB0aGUgZGV2aWNlIHJlZnVzZXMgdGhlIHdyaXRlIC0gdGhlIHJvdyBjb3JyZWN0bHkgZ29lcyBiYWNrIHRvICJSZXZpZXcgMyBvZiA1IiBhbmQgdGhlCmxpbmUgYmVzaWRlIGl0IHN0aWxsIHNheXMgIk5leHQgcmV2aWV3IGluIDcgZGF5cy4iIHdoaWxlIHRoZSByb3cgc2l0cyBkdWUuIFRoZSBjbGFpbSBvdXRsaXZlZCB0aGUgc3RhdGUgaXQgZGVzY3JpYmVkLgoKVGhlIGNhcmQgc2F5cyB3aGF0IGhhcHBlbmVkIG5vdywgaW4gdGhlIHNlbnRlbmNlIHRoZSBhcHAgYWxyZWFkeSB1c2VzIGZvciBhIHJlZnVzZWQgd3JpdGUgKCJDb3VsZCBub3Qgc2F2ZS4gRGV2aWNlCnN0b3JhZ2UgbWF5IGJlIGZ1bGwuIiwgcm91bmQgOTk5MidzIHNlbnRlbmNlLCBhbHJlYWR5IHRyYW5zbGF0ZWQpLCBvbiBhbGwgdGhyZWUgcHJlc3NlcyB0aGF0IG1ha2UgYSBjbGFpbTogIlJldmlld2VkIiwKdGhlIHByZXNzIHRoYXQgZmluaXNoZXMgdGhlIHNlcmllcywgYW5kICJBZGQgZm9yIHJldmlldyIuIFRoZSBndWFyZCBkcml2ZXMgdGhlIGZpcnN0IGFuZCB0aGUgdGhpcmQ6IGEgcmVmdXNlZCBhZGQsIHRoZW4gYQpzdGVwIHRoYXQgbGFuZHMgYW5kIGNsYWltcyBzZXZlbiBkYXlzLCB0aGVuIGEgd2VlayBvbiBhbmQgYSByZWZ1c2VkIHN0ZXAsIGFuZCBpdCByZXF1aXJlcyB0aGUgb2xkIGNsYWltIHRvIGJlIGdvbmUgYW5kCnRoZSBzdG9yZSB0byBiZSB1bnRvdWNoZWQuIFJlZC1maXJzdDogb24gdGhlIGJhc2UgdGhlIHJlZnVzZWQgYWRkIHNheXMgbm90aGluZyBhdCBhbGwsIGFuZCB0aGUgcmVmdXNlZCBzdGVwIGxlYXZlcwoiTmV4dCByZXZpZXcgaW4gNyBkYXlzLiIgc3RhbmRpbmcuCgpOb3QgY292ZXJlZDogYSByZWZ1c2VkIHdyaXRlIG9uIHRoZSBzZXJpZXMtZmluaXNoaW5nIHByZXNzIChzYW1lIGVkaXQsIG9uZSBsaW5lLCBub3QgZHJpdmVuIGhlcmUpLCBhbmQgYSByZWFsIGZ1bGwKZGV2aWNlOiB0aGUgcmVmdXNhbCBpcyBhIFN0b3JhZ2Uuc2V0SXRlbSB0aGF0IHRocm93cywgd2hpY2ggaXMgdGhlIHNoYXBlIGEgZnVsbCBkZXZpY2UgdGFrZXMuCg=='
REFUSED = 'T("Could not save. Device storage may be full.")'

OLD_FINISH = "if(e.s+1>=GAPS.length){delete rv[id];save();paint();if(!rv[id])say(T('Review series finished.'));return;}"
NEW_FINISH = ("if(e.s+1>=GAPS.length){delete rv[id];save();paint();if(!rv[id])say(T('Review series finished.'));"
              "else say(" + REFUSED + ");return;}")

OLD_STEP = "if(rv[id]&&rv[id].s===e.s)say(T('Next review in {n} days.').replace('{n}',GAPS[e.s]));});"
NEW_STEP = ("// Round 13862 (w9-notes): the sentence above is the claim. When the device refused the write the row went back\n"
            "        // to the step the store holds and this line stayed as it was, still claiming a next review beside a row that\n"
            "        // is due now. A refused write says so instead, in the sentence the app already uses for one.\n"
            "        if(rv[id]&&rv[id].s===e.s)say(T('Next review in {n} days.').replace('{n}',GAPS[e.s]));\n"
            "        else say(" + REFUSED + ");});")

OLD_ADD = "if(rv[id])say(T('Added for review. First review tomorrow.'));});"
NEW_ADD = ("if(rv[id])say(T('Added for review. First review tomorrow.'));\n"
           "    // Round 13862 (w9-notes): the same for the add. A refused write leaves the video out of review, so the card\n"
           "    // says the write was refused rather than keeping whatever it said before.\n"
           "    else say(" + REFUSED + ");});")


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
    for o, nw in ((OLD_FINISH, NEW_FINISH), (OLD_STEP, NEW_STEP), (OLD_ADD, NEW_ADD)):
        assert s.count(o) == 1, (o[:70], s.count(o))
        s = s.replace(o, nw, 1)
    write(old, s)
    subprocess.check_call(['node', 'scripts/vp-relink.cjs', old], stdout=subprocess.DEVNULL)

    note = read('docs/lane-notes/moments-notes-lyrics.md')
    if '## Round %s (w9)' % N not in note:
        if not note.endswith('\n'):
            note += '\n'
        write('docs/lane-notes/moments-notes-lyrics.md', note + base64.b64decode(SECTION_B64).decode('utf-8'))

    idx = read('docs/lane-notes.md')
    idx = idx.replace('moments-notes-lyrics.md) | 116 |', 'moments-notes-lyrics.md) | 117 |', 1)
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % rows_sum(idx), idx, count=1)
    write('docs/lane-notes.md', idx)

    nums = 'rounds/NUMBERS.md'
    rows = read(nums)
    row = '| %s | w9-notes | 2026-12-24 | Round %s (w9): the review card says a refused write |' % (N, N)
    if '| %s |' % N not in rows:
        if not rows.endswith('\n'):
            rows += '\n'
        write(nums, rows + row + '\n')
    print('applied round %s onto %s' % (N, old))
