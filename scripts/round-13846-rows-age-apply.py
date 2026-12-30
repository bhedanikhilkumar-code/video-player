#!/usr/bin/env python3
"""Round 13846 (w9-notes): the Watch later row and the bin row count their days from the clock again."""
import base64, io, os, re, subprocess

N = '13846'
GUARD = 'tests/round13846-the-watch-later-and-bin-rows-count-days-from-the-clock.browser.cjs'
GUARD_B64 = 'Ly8gUm91bmQgMTM4NDYgKHc5LW5vdGVzKTogdGhlIFdhdGNoIGxhdGVyIHJvdydzICJBZGRlZCAuLi4iIGFuZCB0aGUgYmluIHJvdydzICJ0b2RheSIgYW5kICJOIGRheXMgbGVmdCIgcmVhZCB0aGUgY2xvY2sgYWdhaW4uCi8vCi8vIE1lYXN1cmVkIG9uIHRoZSBiYXNlIHdpdGggdGhlIGRldmljZSBjbG9jayBtb3ZlZCB3aGlsZSB0aGUgcGFnZSBzdGF5ZWQgb3BlbjogYSBXYXRjaCBsYXRlciByb3cgc2F2ZWQgYSBtaW51dGUgYWdvIHJlYWQKLy8gIkFkZGVkIHRvZGF5IiBhbmQgc3RpbGwgcmVhZCAiQWRkZWQgdG9kYXkiIHR3ZW50eS1zaXggaG91cnMgbGF0ZXIsIGFuZCBhIGJpbiByb3cgcmVtb3ZlZCB0d28gaG91cnMgYWdvIHJlYWQKLy8gInRvZGF5IC0gMzAgZGF5cyBsZWZ0IiBhbmQga2VwdCBib3RoIHNlbnRlbmNlcyB3aGlsZSBpdHMgZGVhZGxpbmUgbW92ZWQgYSBkYXkgY2xvc2VyLiBCb3RoIHNlbnRlbmNlcyB3ZXJlIHdyaXR0ZW4gd2hlbgovLyB0aGUgcm93IHdhcyBidWlsdCBhbmQgbm90aGluZyByZXBhaW50ZWQgdGhlbS4gVGhleSByaWRlIHRoZSBhZ2UgcmVnaXN0cnkgZnJvbSByb3VuZCAxMzc2MyBub3c6IGEgbWludXRlIHRpY2sgZm9yIGEgdGFiCi8vIHRoYXQgc3RheXMgb3BlbiwgYW5kIGEgcmVwYWludCB3aGVuIHRoZSB0YWIgY29tZXMgYmFjaywgdGhlIHRleHQgcmV3cml0dGVuIGluIHBsYWNlIHNvIGEgcm93IGRvZXMgbm90IG1vdmUgdW5kZXIgYQovLyBmaW5nZXIuIFRoZSB0d28gYmluIHNlbnRlbmNlcyBhcmUgY2hlY2tlZCBzZXBhcmF0ZWx5LCBiZWNhdXNlIHRoZXkgYXJlIHR3byBudW1iZXJzIG9mZiBvbmUgdGltZXN0YW1wOiB0aGUgYWdlIHJlYWRzIHRoZQovLyBjbG9jayBmb3J3YXJkIGZyb20gdGhlIHJlbW92YWwsIGFuZCB0aGUgZGVhZGxpbmUgY291bnRzIGJhY2sgZnJvbSB0aGUgMzAgZGF5cyB0aGUgcGFuZWwgbmFtZXMuCi8vCi8vIFdoYXQgdGhpcyBmaWxlIGRvZXMgbm90IGNvdmVyOiBhIGJpbiByb3cgd2hvc2UgZGVhZGxpbmUgcGFzc2VzIHdoaWxlIHRoZSBwYWdlIGlzIG9wZW4gKHRoZSBsb2FkIGZpbHRlciBkcm9wcyBpdCwgYW5kIGEKLy8gcmVwYWludCBpcyBub3QgYSByZS1yZWFkIC0gdGhhdCB3b3VsZCBuZWVkIHRoZSBsaXN0IHJlYnVpbHQpLCBhbmQgYSByZWFsIGJhY2tncm91bmRlZCBicm93c2VyOiB0aGUgdmlzaWJpbGl0eSBmbGFnIGFuZAovLyB0aGUgZXZlbnQgYXJlIGZpcmVkIGJ5IHRoZSB0ZXN0Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLmFkZEluaXRTY3JpcHQoKCkgPT4gewogICAgd2luZG93Ll9fb2ZmID0gMDsKICAgIGNvbnN0IFJlYWxEYXRlID0gRGF0ZSwgUmVhbE5vdyA9IFJlYWxEYXRlLm5vdy5iaW5kKFJlYWxEYXRlKTsKICAgIGZ1bmN0aW9uIEZha2VEYXRlKCkgewogICAgICBpZiAoYXJndW1lbnRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG5ldyBSZWFsRGF0ZShSZWFsTm93KCkgKyB3aW5kb3cuX19vZmYpOwogICAgICByZXR1cm4gbmV3IChGdW5jdGlvbi5wcm90b3R5cGUuYmluZC5hcHBseShSZWFsRGF0ZSwgW251bGxdLmNvbmNhdChBcnJheS5wcm90b3R5cGUuc2xpY2UuY2FsbChhcmd1bWVudHMpKSkpKCk7CiAgICB9CiAgICBGYWtlRGF0ZS5ub3cgPSAoKSA9PiBSZWFsTm93KCkgKyB3aW5kb3cuX19vZmY7CiAgICBGYWtlRGF0ZS5wYXJzZSA9IFJlYWxEYXRlLnBhcnNlOyBGYWtlRGF0ZS5VVEMgPSBSZWFsRGF0ZS5VVEM7IEZha2VEYXRlLnByb3RvdHlwZSA9IFJlYWxEYXRlLnByb3RvdHlwZTsKICAgIHdpbmRvdy5EYXRlID0gRmFrZURhdGU7CiAgICB3aW5kb3cuX19hZHZhbmNlID0gKG1zKSA9PiB7IHdpbmRvdy5fX29mZiArPSBtczsgfTsKICAgIHdpbmRvdy5fX2hpZGUgPSAoaCkgPT4gewogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkoZG9jdW1lbnQsICdoaWRkZW4nLCB7IGNvbmZpZ3VyYWJsZTogdHJ1ZSwgZ2V0OiAoKSA9PiBoIH0pOwogICAgICBPYmplY3QuZGVmaW5lUHJvcGVydHkoZG9jdW1lbnQsICd2aXNpYmlsaXR5U3RhdGUnLCB7IGNvbmZpZ3VyYWJsZTogdHJ1ZSwgZ2V0OiAoKSA9PiAoaCA/ICdoaWRkZW4nIDogJ3Zpc2libGUnKSB9KTsKICAgICAgZG9jdW1lbnQuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ3Zpc2liaWxpdHljaGFuZ2UnKSk7CiAgICB9OwogIH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgREFZID0gODY0MDAwMDAsIEhPVVIgPSAzNjAwMDAwLCBub3cgPSBEYXRlLm5vdygpOwogICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBKU09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIGxhbmdQaWNrMzYwOiB0cnVlLCBsb3dGeEhpbnRlZDogdHJ1ZSB9KSk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsKICAgICAgcXVldWU6IFtdLCBmYXZzOiBbXSwgaGlzdDogW10sCiAgICAgIGxhdGVyOiBbeyBpZDogJ2FhYWFhYWFhYWExJywgdGl0bGU6ICdMYXRlciBvbmUnLCB0czogbm93IC0gNjAwMDAgfV0KICAgIH0pKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1iaW4udjEnLCBKU09OLnN0cmluZ2lmeShbCiAgICAgIHsgaXRlbTogeyBpZDogJ2JiYmJiYmJiYmIyJywgdGl0bGU6ICdCaW4gbGF0ZScgfSwgbGlzdDogJ2xhdGVyJywgYXQ6IG5vdyAtIDI4ICogREFZIH0sCiAgICAgIHsgaXRlbTogeyBpZDogJ2NjY2NjY2NjY2MzJywgdGl0bGU6ICdCaW4gZnJlc2gnIH0sIGxpc3Q6ICdmYXZzJywgYXQ6IG5vdyAtIDIgKiBIT1VSIH0KICAgIF0pKTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2RldGFpbHMnKS5mb3JFYWNoKGQgPT4geyBkLm9wZW4gPSB0cnVlOyB9KTsgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdiaW5CdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogIGNvbnN0IHJlYWQgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGFkZCA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLWx0czEzODQ2XScpOwogICAgY29uc3QgYmluID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdbZGF0YS1iYXQxMzg0Nl0nKSkubWFwKGVsID0+IChlbC50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpKTsKICAgIHJldHVybiB7IGFkZGVkOiBhZGQgPyAoYWRkLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgOiBudWxsLCBiaW46IGJpbiB9OwogIH0pOwogIGNvbnN0IGZpcnN0ID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5vayhmaXJzdC5hZGRlZCwgJ3ByZW1pc2U6IGEgV2F0Y2ggbGF0ZXIgcm93IGNhcnJpZXMgdGhlIHNhdmVkIHRpbWUgaXRzIGFnZSBpcyByZWJ1aWx0IGZyb206ICcgKyBKU09OLnN0cmluZ2lmeShmaXJzdCkpOwogIGFzc2VydC5tYXRjaChmaXJzdC5hZGRlZCwgL0FkZGVkIHRvZGF5LywgJ3ByZW1pc2U6IGEgcm93IHNhdmVkIGEgbWludXRlIGFnbyByZWFkcyB0b2RheTogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0LmFkZGVkKSk7CiAgYXNzZXJ0LmVxdWFsKGZpcnN0LmJpbi5sZW5ndGgsIDQsICdwcmVtaXNlOiB0d28gYmluIHJvd3MsIGVhY2ggd2l0aCBhbiBhZ2UgYW5kIGEgZGVhZGxpbmU6ICcgKyBKU09OLnN0cmluZ2lmeShmaXJzdC5iaW4pKTsKICBhc3NlcnQub2soZmlyc3QuYmluLmluZGV4T2YoJzI4IGRheXMgYWdvJykgPj0gMCB8fCAvMjggZGF5cyBhZ28vLnRlc3QoZmlyc3QuYmluLmpvaW4oJyB8ICcpKSwgJ3ByZW1pc2U6IGEgcm93IHJlbW92ZWQgMjggZGF5cyBhZ28gc2F5cyBzbzogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0LmJpbikpOwogIGFzc2VydC5tYXRjaChmaXJzdC5iaW4uam9pbignIHwgJyksIC8yIGRheXMgbGVmdC8sICdwcmVtaXNlOiBhbmQgaXQgaGFzIHR3byBkYXlzIG9mIHRoZSB0aGlydHkgbGVmdDogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0LmJpbikpOwogIGFzc2VydC5tYXRjaChmaXJzdC5iaW4uam9pbignIHwgJyksIC90b2RheS8sICdwcmVtaXNlOiBhIHJvdyByZW1vdmVkIHR3byBob3VycyBhZ28gcmVhZHMgdG9kYXk6ICcgKyBKU09OLnN0cmluZ2lmeShmaXJzdC5iaW4pKTsKCiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuX19oaWRlKHRydWUpKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2FkdmFuY2UoMjYgKiAzNjAwMDAwKSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9faGlkZShmYWxzZSkpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CiAgY29uc3QgYWZ0ZXIgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0Lm1hdGNoKGFmdGVyLmFkZGVkLCAvQWRkZWQgeWVzdGVyZGF5LywgJ3R3ZW50eS1zaXggaG91cnMgb24sIHRoZSBXYXRjaCBsYXRlciByb3cgY291bnRzIGEgZGF5OiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuYWRkZWQpKTsKICBhc3NlcnQubWF0Y2goYWZ0ZXIuYmluLmpvaW4oJyB8ICcpLCAvMSBkYXkgbGVmdC8sICdhbmQgdGhlIGJpbiByb3cgYSBkYXkgZnJvbSBpdHMgZGVhZGxpbmUgc2F5cyBvbmUgZGF5IGxlZnQ6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlci5iaW4pKTsKICBhc3NlcnQubWF0Y2goYWZ0ZXIuYmluLmpvaW4oJyB8ICcpLCAveWVzdGVyZGF5LywgJ2FuZCB0aGUgcm93IHJlbW92ZWQgdHdvIGhvdXJzIGFnbyBub3cgcmVhZHMgeWVzdGVyZGF5OiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuYmluKSk7Cn0pLnRoZW4oKCkgPT4gcHJvY2Vzcy5leGl0KDApLCAoZSkgPT4geyBjb25zb2xlLmVycm9yKGUgJiYgZS5zdGFjayB8fCBlKTsgcHJvY2Vzcy5leGl0KDEpOyB9KTsK'
SECTION_B64 = 'IyMgUm91bmQgMTM4NDYgKHc5KTogdGhlIFdhdGNoIGxhdGVyIHJvdyBhbmQgdGhlIGJpbiByb3cgY291bnQgdGhlaXIgZGF5cyBmcm9tIHRoZSBjbG9jayBhZ2FpbgoKVGhlIG90aGVyIHR3byBvZiB0aGUgdGhyZWUgc2VudGVuY2VzIDEzNzYzIGxlZnQgb3V0LCBhbmQgdGhleSBhcmUgdHdvIGRpZmZlcmVudCBjbG9ja3Mgb2ZmIG9uZSB0aW1lc3RhbXAuIEEgV2F0Y2ggbGF0ZXIKcm93IHNhaWQgIkFkZGVkIHRvZGF5IiBiZWNhdXNlIHRoZSBhZ2Ugd2FzIHdyaXR0ZW4gd2hlbiB0aGUgcm93IHdhcyBidWlsdDogbWVhc3VyZWQgd2l0aCB0aGUgZGV2aWNlIGNsb2NrIG1vdmVkIGFuZCB0aGUKcGFnZSBsZWZ0IG9wZW4sIGl0IHN0aWxsIHNhaWQgIkFkZGVkIHRvZGF5IiB0d2VudHktc2l4IGhvdXJzIGxhdGVyLiBUaGUgYmluIHJvdyBjYXJyaWVzIHR3byBudW1iZXJzIG9mZiB0aGUgcmVtb3ZhbCB0aW1lIC0KInRvZGF5IiBjb3VudGluZyBmb3J3YXJkLCAiTiBkYXlzIGxlZnQiIGNvdW50aW5nIGJhY2sgZnJvbSB0aGUgMzAgZGF5cyB0aGUgcGFuZWwgbmFtZXMgLSBhbmQgYm90aCB3ZXJlIHdyaXR0ZW4gb25jZSwgc28gYQpyb3cgdHdvIGhvdXJzIG9sZCByZWFkICJ0b2RheSAtIDMwIGRheXMgbGVmdCIgYSBkYXkgbGF0ZXIsIHdpdGggYSBkYXkgb2YgaXRzIHRoaXJ0eSBnb25lLgoKQm90aCByaWRlIHRoZSAxMzc2MyByZWdpc3RyeSBub3csIHRoZSB0ZXh0IHJld3JpdHRlbiBpbiBwbGFjZSBzbyBubyByb3cgbW92ZXMgdW5kZXIgYSBmaW5nZXI6IHRoZSBXYXRjaCBsYXRlciByb3cga2VlcHMKaXRzIHNhdmVkIHRpbWUgaW4gYGRhdGEtbHRzMTM4NDZgLCBhbmQgdGhlIGJpbiByb3cncyB0d28gc2VudGVuY2VzIGFyZSB0aGVpciBvd24gc3BhbnMgY2FycnlpbmcgdGhlIHJlbW92YWwgdGltZSBhbmQgdGhlCndpbmRvdyB0aGUgcGFuZWwgbmFtZXMgKGBkYXRhLWJhdDEzODQ2YCwgYGRhdGEtYmtlZXAxMzg0NmApLCBzbyB0aGUgZGVhZGxpbmUgY2Fubm90IGRyaWZ0IGZyb20gdGhlIGNvbnN0YW50IHRoZSBsb2FkCmZpbHRlciBkcm9wcyByb3dzIGJ5LiBHdWFyZDogYHJvdW5kMTM4NDYtdGhlLXdhdGNoLWxhdGVyLWFuZC1iaW4tcm93cy1jb3VudC1kYXlzLWZyb20tdGhlLWNsb2NrLmJyb3dzZXIuY2pzYCAtIHNlZWQgYQpyb3cgc2F2ZWQgYSBtaW51dGUgYWdvIGFuZCB0d28gYmluIHJvd3MgKDI4IGRheXMgYW5kIHR3byBob3VycyBvbGQpLCByZWFkICJBZGRlZCB0b2RheSIgLyAiMiBkYXlzIGxlZnQiIC8gInRvZGF5IiwgaGlkZQp0aGUgdGFiLCBtb3ZlIHRoZSBjbG9jayB0d2VudHktc2l4IGhvdXJzLCBzaG93IGl0LCByZWFkICJBZGRlZCB5ZXN0ZXJkYXkiIC8gIjEgZGF5IGxlZnQiIC8gInllc3RlcmRheSIuIFJlZC1maXJzdDogd2l0aAp0aGUgdHdvIHJlZ2lzdHJ5IHB1c2hlcyByZW1vdmVkLCB0aGUgdGhyZWUgc2VudGVuY2VzIHN0YXllZCB3aGVyZSB0aGV5IHdlcmUuCgpOb3QgY292ZXJlZCwgc2FpZCByYXRoZXIgdGhhbiBpbXBsaWVkOiBhIGJpbiByb3cgd2hvc2UgZGVhZGxpbmUgcGFzc2VzIHdoaWxlIHRoZSBwYWdlIGlzIG9wZW4gaXMgZHJvcHBlZCBieSB0aGUgbG9hZApmaWx0ZXIsIGFuZCBhIHJlcGFpbnQgaXMgbm90IGEgcmUtcmVhZCAtIHRoYXQgd291bGQgbmVlZCB0aGUgbGlzdCByZWJ1aWx0OyBhbmQgdGhlIGhpZGRlbi10YWIgY2FzZSBpcyBhIHByb3h5LCBzaW5jZSB0aGUKdGVzdCBmaXJlcyB0aGUgdmlzaWJpbGl0eSBmbGFnIGFuZCBldmVudCBpdHNlbGYuCg=='
LESSONS_B64 = 'IyBUd28gbGFuZGluZyBsZXNzb25zIGZyb20gcm91bmQgMTM3OTYgKHc5LCAyMDI2LTEyLTI0KSAtIGZvciBkb2NzL2xhbmUtbm90ZXMvbGF1bmNoaW5nLm1kCgpCb3RoIGNvc3QgYSB3aW5kb3cgdG9uaWdodCwgYW5kIGJvdGggd2VyZSByZWFkIGFzICJ0aGUgcnVuIHdhcyBjdXQiIGJlZm9yZSB0aGUgbG9nIHNhaWQgb3RoZXJ3aXNlLgoKIyMgMS4gQSBwcmVwIHRoYXQgcmVzZXRzIHRoZSB0cmVlIGRlbGV0ZXMgYW4gdW50cmFja2VkIHJvdW5kIHNjcmlwdCAtIGFuZCBhIHN0YXNoIHJlY292ZXJ5IG1ha2VzIGl0IHdvcnNlCgpUaGUgcm91bmQncyBhcHBseSBhbmQgcHJlcCBzY3JpcHRzIGxpdmUgaW4gdGhlIHRyZWUgdW50cmFja2VkIHVudGlsIHRoZXkgbGFuZC4gVGhlIHByZXAgc3RhcnRzIHdpdGgKYGdpdCByZXNldCAtLWhhcmQgIiRCQVNFImAsIHdoaWNoIGxlYXZlcyB1bnRyYWNrZWQgZmlsZXMgYWxvbmUgLSBzbyB0aGV5IG5vcm1hbGx5IHN1cnZpdmUuIEJ1dCBhCmBnaXQgY2hlY2tvdXQgc3Rhc2hAezB9XjMgLS0gPHBhdGhzPmAgcmVjb3Zlcnkgc3RhZ2VzIHRoZW0sIGFuZCB0aGVuIHRoZSBzYW1lIHJlc2V0IHJlbW92ZXMgdGhlbS4KClRoZSBsYW5kaW5nIHRoZW4gZGllcyBpbiBgY29tbWl0X2FkZGl0aW9uc2Agd2l0aApgRmlsZU5vdEZvdW5kRXJyb3I6IC4uLiBzY3JpcHRzL3JvdW5kLTxuPi1hcHBseS5weWAsIGJlY2F1c2UgdGhlIGBmaWxlc2AgbGlzdCBuYW1lcyBhIGZpbGUgdGhhdCBubyBsb25nZXIKZXhpc3RzLiBOb3RoaW5nIGlzIGNvbW1pdHRlZCwgbm8gZ2F0ZSBsaW5lIGlzIHByaW50ZWQsIGFuZCB0aGUgbG9nIGxvb2tzIGxpa2UgYSBjdXQgcnVuLgoKVHdvIHdheXMgb3V0LCBib3RoIGZpbmU6IHJlY292ZXIgd2l0aCBgZ2l0IGNoZWNrb3V0IHN0YXNoQHswfV4zIC0tIDxwYXRocz5gIHRoZW4gYGdpdCByZXNldCAtLSA8cGF0aHM+YCB0bwp1bnN0YWdlIHRoZW0sIG9yIGhhdmUgdGhlIHByZXAgd3JpdGUgdGhlbSBpbnRvIHRoZSB0cmVlIGZyb20gYSAvdG1wIGNvcHkgYWZ0ZXIgdGhlIHJlc2V0LiBUaGUgZmlyc3Qga2VlcHMKdGhlIGNvbnZlbnRpb24gdGhhdCBhIHJvdW5kJ3Mgc2NyaXB0cyBhcmUgb3JkaW5hcnkgdW50cmFja2VkIGZpbGVzOyB0aGUgc2Vjb25kIHN1cnZpdmVzIGEgY29sZCAvdG1wLgoKUmVhZCB0aGUgbG9nIGZvciBgVHJhY2ViYWNrYCBhbmQgYEZpbGVOb3RGb3VuZEVycm9yYCBiZWZvcmUgY2FsbGluZyBhIHJ1biBjdXQuCgojIyAyLiBwYWNrYWdlLmpzb24gYmVsb25ncyBpbiBgLS1maWxlc2AsIG5vdCBpbiB0aGUgcGF0Y2ggbW9kdWxlCgpBIHdob2xlLWZpbGUgcGF0Y2ggbW9kdWxlIHRoYXQgY2FycmllcyBwYWNrYWdlLmpzb24gaXMgYSBjbGFpbSB0aGF0IG5vYm9keSBlbHNlIGNoYW5nZWQgdGhlIGZpbGUuIFdoZW4KYW5vdGhlciBsYW5lJ3MgdmVyc2lvbiBidW1wIGxhbmRlZCBiZXR3ZWVuIHRoZSBwcmVwIGFuZCB0aGUgbGFuZGluZywgdGhlIGdhdGUgcmVmdXNlczoKCiAgICBBQk9SVDogdGhlIHBhdGNoIG1vZHVsZSAuLi4gZGVjbGFyZXMgcGFja2FnZS5qc29uIGFzIGEgd2hvbGUgZmlsZSwgYW5kIHRoZSBjb3B5IGl0IGNhcnJpZXMgZHJvcHMgYQogICAgbGluZSBubyBwYXRjaCBzY3JpcHQgYWNjb3VudHMgZm9yOiAnICAidmVyc2lvbiI6ICI2Ni4xLjAiLCcKCmFuZCBpdCBpcyByaWdodCB0bzogdGhlIG1vZHVsZSB3b3VsZCBoYXZlIHJldmVydGVkIHRoYXQgbGFuZSdzIGNoYW5nZSBhbmQgbWVyZ2VkIGdyZWVuLgoKS2VlcCBwYWNrYWdlLmpzb24gaW4gYC0tZmlsZXNgIHNvIHRoZSBsYW5kaW5nIHN0aWxsIGRlcml2ZXMgYSB2ZXJzaW9uIGFuZCBjdXRzIGEgdGFnLCBhbmQga2VlcCBpdCBvdXQgb2YKdGhlIG1vZHVsZSAoZHJvcCBpdCBmcm9tIHRoZSBta3BhdGNoIGFyZ3VtZW50IGxpc3QpLiBUaGUgbGFuZGluZyB3cml0ZXMgdGhlIHZlcnNpb24gaXRzZWxmIGFmdGVyIHRoZSBwcmVwCigicHV0IDY2LjIuMCBpbnRvIHBhY2thZ2UuanNvbiBhZnRlciB0aGUgcHJlcCAtIHRoZSB2ZXJzaW9uIGlzIHRoZSBsYW5kaW5nJ3MgdG8gd3JpdGUsIG5vdCB0aGUgbGFuZSdzIikgYW5kCnRoZSB2ZXJzaW9uIGNoZWNrIHRoZW4gdGFrZXMgdGhlIG51bWJlciB0aGUgbGFuZGluZyBjaG9zZS4gVGhyZWUgbGFuZXMgcmVhY2hlZCB0aGlzIGluZGVwZW5kZW50bHkgb24KMjAyNi0xMi0yNC4K'

OLD_AGE = '      var ageEl = document.createElement("span"); ageEl.className = "later-age";'
NEW_AGE = ('      var ageEl = document.createElement("span"); ageEl.className = "later-age later-added13846";\n'
           '      ageEl.dataset.lts13846 = item.ts;   // Round 13846 (w9-notes): the row keeps its saved time so its "Added ..." can be rebuilt')

OLD_BIN_AGE = '          t.appendChild(document.createTextNode(" \\u00b7 " + ageT12916));'
NEW_BIN_AGE = ('          var ageS12916 = document.createElement("span"); ageS12916.className = "bin-age";\n'
               '          ageS12916.dataset.bat13846 = b.at; ageS12916.dataset.bkeep13846 = BIN_KEEP_DAYS;\n'
               '          ageS12916.textContent = " \\u00b7 " + ageT12916; t.appendChild(ageS12916);')

OLD_BIN_LEFT = '          t.appendChild(document.createTextNode(" \\u00b7 " + leftT13143));'
NEW_BIN_LEFT = ('          var leftS13143 = document.createElement("span"); leftS13143.className = "bin-left";\n'
                '          leftS13143.dataset.bat13846 = b.at; leftS13143.dataset.bkeep13846 = BIN_KEEP_DAYS;\n'
                '          leftS13143.textContent = " \\u00b7 " + leftT13143; t.appendChild(leftS13143);')

ANCHOR = '  window.__vpAgePaint13763.push(function () { laterOldRender(); });\n  laterOldRender();\n'

PAINTER = (
 '  // Round 13846 (w9-notes): the Watch later row\'s "Added today" and the bin row\'s "today - N days left" were written\n'
 '  // when the row was built and never again, so a tab left open overnight kept yesterday\'s answer. They ride the 13763\n'
 '  // registry: a minute tick and a repaint when the tab comes back, the text rewritten in place so no row moves.\n'
 '  function laterAdded13846() {\n'
 '    var els = document.querySelectorAll(\'[data-lts13846]\');\n'
 '    for (var i = 0; i < els.length; i++) {\n'
 '      var ts = Number(els[i].dataset.lts13846); if (!ts) continue;\n'
 '      var d = vpDayDiff8777(ts);\n'
 '      var t = d < 0 ? T("Added") + " " + vpDayDate8777(ts) : d === 0 ? T("Added today") : d === 1 ? T("Added yesterday") : T("Added") + " " + d + T(" days ago");\n'
 '      if (els[i].textContent !== t) els[i].textContent = t;\n'
 '    }\n'
 '  }\n'
 '  function binAges13846() {\n'
 '    var els = document.querySelectorAll(\'[data-bat13846]\');\n'
 '    for (var i = 0; i < els.length; i++) {\n'
 '      var at = Number(els[i].dataset.bat13846), keep = Number(els[i].dataset.bkeep13846);\n'
 '      if (!at || !keep) continue;\n'
 '      var t;\n'
 '      if (els[i].className.indexOf("bin-left") >= 0) {\n'
 '        var leftD = Math.ceil((keep * 86400000 - (Date.now() - at)) / 86400000);\n'
 '        t = " \\u00b7 " + (leftD <= 0 ? T("less than a day left") : leftD === 1 ? T("1 day left") : leftD + T(" days left"));\n'
 '      } else {\n'
 '        var dd = Math.floor((Date.now() - at) / 86400000);\n'
 '        t = " \\u00b7 " + (dd <= 0 ? T("today") : dd === 1 ? T("yesterday") : dd + T(" days ago"));\n'
 '      }\n'
 '      if (els[i].textContent !== t) els[i].textContent = t;\n'
 '    }\n'
 '  }\n'
 '  window.__vpAgePaint13763.push(laterAdded13846);\n'
 '  window.__vpAgePaint13763.push(binAges13846);\n')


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
    for o, nw in ((OLD_AGE, NEW_AGE), (OLD_BIN_AGE, NEW_BIN_AGE), (OLD_BIN_LEFT, NEW_BIN_LEFT)):
        assert s.count(o) == 1, (o[:60], s.count(o))
        s = s.replace(o, nw, 1)
    assert s.count(ANCHOR) == 1, s.count(ANCHOR)
    s = s.replace(ANCHOR, ANCHOR + PAINTER, 1)
    write(old, s)
    subprocess.check_call(['node', 'scripts/vp-relink.cjs', old], stdout=subprocess.DEVNULL)

    note = read('docs/lane-notes/moments-notes-lyrics.md')
    if '## Round %s (w9)' % N not in note:
        if not note.endswith('\n'):
            note += '\n'
        write('docs/lane-notes/moments-notes-lyrics.md', note + base64.b64decode(SECTION_B64).decode('utf-8'))

    launch = read('docs/lane-notes/launching.md')
    if 'A prep that resets the tree deletes an untracked round script' not in launch:
        if not launch.endswith('\n'):
            launch += '\n'
        write('docs/lane-notes/launching.md', launch + base64.b64decode(LESSONS_B64).decode('utf-8'))

    idx = read('docs/lane-notes.md')
    idx = idx.replace('moments-notes-lyrics.md) | 114 |', 'moments-notes-lyrics.md) | 115 |', 1)
    idx = idx.replace('launching.md) | 30 |', 'launching.md) | 32 |', 1)
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % rows_sum(idx), idx, count=1)
    write('docs/lane-notes.md', idx)

    nums = 'rounds/NUMBERS.md'
    rows = read(nums)
    row = '| %s | w9-notes | 2026-12-24 | Round %s (w9): the watch later and bin rows count days from the clock |' % (N, N)
    if '| %s |' % N not in rows:
        if not rows.endswith('\n'):
            rows += '\n'
        write(nums, rows + row + '\n')
    print('applied round %s onto %s' % (N, old))
