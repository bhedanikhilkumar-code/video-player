#!/usr/bin/env python3
"""Round 13850 (w9-notes): a review row that comes due moves to Due now without rebuilding the list."""
import base64, io, os, re, subprocess

N = '13850'
GUARD = 'tests/round13850-a-row-that-comes-due-moves-without-rebuilding-the-list.browser.cjs'
GUARD_B64 = 'Ly8gUm91bmQgMTM4NTAgKHc5LW5vdGVzKTogYSByZXZpZXcgcm93IHRoYXQgY29tZXMgZHVlIHdoaWxlIHRoZSBwYWdlIGlzIG9wZW4gbW92ZXMgdG8gIkR1ZSBub3ciLCBhbmQgdGhlIGxpc3QgaXMgbm90IHJlYnVpbHQgYXJvdW5kIGl0LgovLwovLyBUaGUgdGhyZWUgcm91bmRzIGJlZm9yZSB0aGlzIG9uZSByZXdyb3RlIGEgc2VudGVuY2UgaW4gcGxhY2U7IHRoaXMgb25lIG1vdmVzIGEgcm93IGJldHdlZW4gdHdvIGxpc3RzLiBUaGUgY2FyZCBidWlsZHMKLy8gIkR1ZSBub3ciIGFuZCAiQ29taW5nIHVwIiBvbmNlLCB3aGVuIGl0IGlzIHBhaW50ZWQsIHNvIGEgcm93IHdob3NlIGRlYWRsaW5lIHBhc3NlZCB3aGlsZSB0aGUgcGFnZSBzdGF5ZWQgb3BlbiBrZXB0Ci8vIHNpdHRpbmcgdW5kZXIgIkNvbWluZyB1cCIgc2F5aW5nICJpbiAxIGRheSIgKGRheXNUbyBjbGFtcHMgYXQgb25lLCBzbyBhIGR1ZSByb3cgbmV2ZXIgc2FpZCAiaW4gMCBkYXlzIikgYW5kIHdpdGhvdXQgdGhlCi8vIFBsYXkgYW5kIFJldmlld2VkIGJ1dHRvbnMgYSBkdWUgcm93IGNhcnJpZXMuIFRoZSB0aWNrIG5vdyByZS1yZWFkcyBlYWNoIHJvdydzIGRlYWRsaW5lIGFuZCByZWJ1aWxkcyBvbmx5IHRoZSByb3cgd2hvc2UKLy8gc2lkZSBjaGFuZ2VkLgovLwovLyBUaGUgcG9pbnQgb2YgdGhpcyBndWFyZCBpcyB3aGF0IGl0IGRvZXMgTk9UIGFsbG93OiB0aGUgdW50b3VjaGVkIHJvdyBpcyBtYXJrZWQgb24gdGhlIERPTSBub2RlIGl0c2VsZiwgYW5kIGFmdGVyIHRoZQovLyBtb3ZlIGl0IG11c3QgYmUgdGhlIHNhbWUgbm9kZSB3aXRoIHRoZSBzYW1lIHRleHQuIEEgcmVidWlsZCBvZiB0aGUgd2hvbGUgY2FyZCB3b3VsZCBwYXNzIGEgY291bnQtYmFzZWQgY2hlY2sgYW5kIGZhaWwKLy8gdGhpcyBvbmUsIHdoaWNoIGlzIHRoZSBmYWlsdXJlIGEgcGVyc29uIGZlZWxzIC0gdGhlIGxpc3QgcmVwYWludGluZyB1bmRlciBhIGZpbmdlci4KLy8KLy8gV2hhdCB0aGlzIGZpbGUgZG9lcyBub3QgY292ZXI6IGEgcm93IGxlYXZpbmcgIkR1ZSBub3ciIChvbmx5ICJSZXZpZXdlZCIgZG9lcyB0aGF0LCBhbmQgaXQgcmVwYWludHMgdGhlIGNhcmQgYWxyZWFkeSksCi8vIGFuZCBhIHJlYWwgYmFja2dyb3VuZGVkIGJyb3dzZXI6IHRoZSB2aXNpYmlsaXR5IGZsYWcgYW5kIHRoZSBldmVudCBhcmUgZmlyZWQgYnkgdGhlIHRlc3QuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwoKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGF3YWl0IHAuYWRkSW5pdFNjcmlwdCgoKSA9PiB7CiAgICB3aW5kb3cuX19vZmYgPSAwOwogICAgY29uc3QgUmVhbERhdGUgPSBEYXRlLCBSZWFsTm93ID0gUmVhbERhdGUubm93LmJpbmQoUmVhbERhdGUpOwogICAgZnVuY3Rpb24gRmFrZURhdGUoKSB7CiAgICAgIGlmIChhcmd1bWVudHMubGVuZ3RoID09PSAwKSByZXR1cm4gbmV3IFJlYWxEYXRlKFJlYWxOb3coKSArIHdpbmRvdy5fX29mZik7CiAgICAgIHJldHVybiBuZXcgKEZ1bmN0aW9uLnByb3RvdHlwZS5iaW5kLmFwcGx5KFJlYWxEYXRlLCBbbnVsbF0uY29uY2F0KEFycmF5LnByb3RvdHlwZS5zbGljZS5jYWxsKGFyZ3VtZW50cykpKSkoKTsKICAgIH0KICAgIEZha2VEYXRlLm5vdyA9ICgpID0+IFJlYWxOb3coKSArIHdpbmRvdy5fX29mZjsKICAgIEZha2VEYXRlLnBhcnNlID0gUmVhbERhdGUucGFyc2U7IEZha2VEYXRlLlVUQyA9IFJlYWxEYXRlLlVUQzsgRmFrZURhdGUucHJvdG90eXBlID0gUmVhbERhdGUucHJvdG90eXBlOwogICAgd2luZG93LkRhdGUgPSBGYWtlRGF0ZTsKICAgIHdpbmRvdy5fX2FkdmFuY2UgPSAobXMpID0+IHsgd2luZG93Ll9fb2ZmICs9IG1zOyB9OwogICAgd2luZG93Ll9faGlkZSA9IChoKSA9PiB7CiAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eShkb2N1bWVudCwgJ2hpZGRlbicsIHsgY29uZmlndXJhYmxlOiB0cnVlLCBnZXQ6ICgpID0+IGggfSk7CiAgICAgIE9iamVjdC5kZWZpbmVQcm9wZXJ0eShkb2N1bWVudCwgJ3Zpc2liaWxpdHlTdGF0ZScsIHsgY29uZmlndXJhYmxlOiB0cnVlLCBnZXQ6ICgpID0+IChoID8gJ2hpZGRlbicgOiAndmlzaWJsZScpIH0pOwogICAgICBkb2N1bWVudC5kaXNwYXRjaEV2ZW50KG5ldyBFdmVudCgndmlzaWJpbGl0eWNoYW5nZScpKTsKICAgIH07CiAgfSk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBEQVkgPSA4NjQwMDAwMCwgbm93ID0gRGF0ZS5ub3coKTsKICAgIGxvY2FsU3RvcmFnZS5jbGVhcigpOwogICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwogICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nLCBsYW5nUGljazM2MDogdHJ1ZSwgbG93RnhIaW50ZWQ6IHRydWUgfSkpOwogICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXJldmlldy52MScsIEpTT04uc3RyaW5naWZ5KHsKICAgICAgYWFhYWFhYWFhYTE6IHsgdDogJ0R1ZSBzb29uJywgczogMSwgZDogbm93ICsgMzAwMDAgfSwKICAgICAgYmJiYmJiYmJiYjI6IHsgdDogJ0xhdGVyIG9uZScsIHM6IDAsIGQ6IG5vdyArIDMgKiBEQVkgfQogICAgfSkpOwogIH0pOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnZGV0YWlscycpLmZvckVhY2goZCA9PiB7IGQub3BlbiA9IHRydWU7IH0pOyB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGNvbnN0IHJlYWQgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGR1ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdydkR1ZScpLCBuZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3J2TmV4dCcpOwogICAgY29uc3QgcSA9IChyb290LCBpZCkgPT4gKHJvb3QgPyByb290LnF1ZXJ5U2VsZWN0b3IoJ1tkYXRhLXJ2aWQxMzg1MD0iJyArIGlkICsgJyJdJykgOiBudWxsKTsKICAgIGNvbnN0IGEgPSBxKGR1ZSwgJ2FhYWFhYWFhYWExJyksIGIgPSBxKG5leHQsICdiYmJiYmJiYmJiMicpOwogICAgcmV0dXJuIHsKICAgICAgZHVlSGFzSGludDogISEoZHVlICYmIGR1ZS5xdWVyeVNlbGVjdG9yKCcuaGludCcpKSwKICAgICAgZHVlUm93czogZHVlID8gZHVlLnF1ZXJ5U2VsZWN0b3JBbGwoJ1tkYXRhLXJ2aWQxMzg1MF0nKS5sZW5ndGggOiAtMSwKICAgICAgbmV4dFJvd3M6IG5leHQgPyBuZXh0LnF1ZXJ5U2VsZWN0b3JBbGwoJ1tkYXRhLXJ2aWQxMzg1MF0nKS5sZW5ndGggOiAtMSwKICAgICAgYUluRHVlOiAhIWEsCiAgICAgIGFCdXR0b25zOiBhID8gQXJyYXkuZnJvbShhLnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbicpKS5tYXAoeCA9PiAoeC50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpKSA6IFtdLAogICAgICBhVGV4dDogYSA/IChhLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgOiBudWxsLAogICAgICBiSW5OZXh0OiAhIWIsCiAgICAgIGJXaXRuZXNzOiBiID8gISFiLl9fd2l0bmVzczEzODUwIDogbnVsbCwKICAgICAgYlRleHQ6IGIgPyAoYi50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDogbnVsbAogICAgfTsKICB9KTsKICBjb25zdCBmaXJzdCA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZXF1YWwoZmlyc3QubmV4dFJvd3MsIDIsICdwcmVtaXNlOiBib3RoIHJldmlld3MgYXJlIHVuZGVyIENvbWluZyB1cDogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0KSk7CiAgYXNzZXJ0LmVxdWFsKGZpcnN0LmFJbkR1ZSwgZmFsc2UsICdwcmVtaXNlOiB0aGUgb25lIGR1ZSBpbiB0aGlydHkgc2Vjb25kcyBpcyBub3QgZHVlIHlldDogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0KSk7CiAgYXNzZXJ0LmVxdWFsKGZpcnN0LmR1ZUhhc0hpbnQsIHRydWUsICdwcmVtaXNlOiBub3RoaW5nIGlzIGR1ZSwgc28gdGhlIGNhcmQgc2F5cyBzbzogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0KSk7CiAgYXNzZXJ0Lm9rKGZpcnN0LmJUZXh0LCAncHJlbWlzZTogdGhlIHVudG91Y2hlZCByb3cgaGFzIHRleHQgdG8gY29tcGFyZTogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0KSk7CgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCdbZGF0YS1ydmlkMTM4NTA9ImJiYmJiYmJiYmIyIl0nKS5fX3dpdG5lc3MxMzg1MCA9IHRydWU7IH0pOwogIGNvbnN0IGJlZm9yZSA9IGZpcnN0LmJUZXh0OwoKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2hpZGUodHJ1ZSkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fYWR2YW5jZSg0MDAwMCkpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNzAwKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHdpbmRvdy5fX2hpZGUoZmFsc2UpKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgcmVhZCgpOwoKICBhc3NlcnQuZXF1YWwoYWZ0ZXIuYUluRHVlLCB0cnVlLCAndGhlIHJvdyB3aG9zZSBkZWFkbGluZSBwYXNzZWQgbW92ZWQgdG8gRHVlIG5vdzogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyKSk7CiAgYXNzZXJ0Lm9rKGFmdGVyLmFCdXR0b25zLmluZGV4T2YoJ1BsYXknKSA+PSAwLCAnYW5kIGl0IGNhcnJpZXMgdGhlIGJ1dHRvbnMgYSBkdWUgcm93IGhhczogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyLmFCdXR0b25zKSk7CiAgYXNzZXJ0LmRvZXNOb3RNYXRjaChhZnRlci5hVGV4dCB8fCAnJywgL2luIFxkKyBkYXkvLCAnYW5kIGl0IG5vIGxvbmdlciBjbGFpbXMgZGF5cyBsZWZ0OiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIuYVRleHQpKTsKICBhc3NlcnQuZXF1YWwoYWZ0ZXIuZHVlSGFzSGludCwgZmFsc2UsICdhbmQgdGhlICJOb3RoaW5nIGlzIGR1ZSIgbGluZSBpcyBnb25lOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIpKTsKICBhc3NlcnQuZXF1YWwoYWZ0ZXIuYkluTmV4dCwgdHJ1ZSwgJ3RoZSByb3cgdGhhdCBpcyBub3QgZHVlIHN0YXllZCB1bmRlciBDb21pbmcgdXA6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5lcXVhbChhZnRlci5iV2l0bmVzcywgdHJ1ZSwgJ2FuZCBpdCBpcyB0aGUgc2FtZSBub2RlLCBub3QgYSByZWJ1aWx0IG9uZTogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyKSk7CiAgYXNzZXJ0LmVxdWFsKGFmdGVyLmJUZXh0LCBiZWZvcmUsICdhbmQgaXRzIHRleHQgd2FzIG5vdCB0b3VjaGVkOiAnICsgSlNPTi5zdHJpbmdpZnkoeyBiZWZvcmUsIGFmdGVyOiBhZnRlci5iVGV4dCB9KSk7Cn0pLnRoZW4oKCkgPT4gcHJvY2Vzcy5leGl0KDApLCAoZSkgPT4geyBjb25zb2xlLmVycm9yKGUgJiYgZS5zdGFjayB8fCBlKTsgcHJvY2Vzcy5leGl0KDEpOyB9KTsK'
SECTION_B64 = 'IyMgUm91bmQgMTM4NTAgKHc5KTogYSByZXZpZXcgcm93IHRoYXQgY29tZXMgZHVlIG1vdmVzIHRvIER1ZSBub3csIGFuZCB0aGUgbGlzdCBpcyBub3QgcmVidWlsdCBhcm91bmQgaXQKClRoZSBsYXN0IG9mIHRoZSBmYW1pbHkgMTM3NjMgbGVmdCBvdXQsIGFuZCBhIGRpZmZlcmVudCBzaGFwZTogdGhlIHRocmVlIHJvdW5kcyBiZWZvcmUgdGhpcyBvbmUgcmV3cm90ZSBhIHNlbnRlbmNlIGluCnBsYWNlLCB0aGlzIG9uZSBtb3ZlcyBhIHJvdyBiZXR3ZWVuIHR3byBsaXN0cy4gVGhlIHJldmlldyBjYXJkIGJ1aWxkcyAiRHVlIG5vdyIgYW5kICJDb21pbmcgdXAiIG9uY2UsIHdoZW4gaXQgaXMKcGFpbnRlZCwgc28gYSByb3cgd2hvc2UgZGVhZGxpbmUgcGFzc2VkIHdoaWxlIHRoZSBwYWdlIHN0YXllZCBvcGVuIGtlcHQgc2l0dGluZyB1bmRlciAiQ29taW5nIHVwIiB3aXRoIG5vIFBsYXkgYnV0dG9uIC0KYW5kIGl0IG5ldmVyIHNhaWQgImluIDAgZGF5cyIsIGJlY2F1c2UgZGF5c1RvIGNsYW1wcyBhdCBvbmUsIHNvIGEgZHVlIHJvdyBjbGFpbWVkIGl0IGhhZCBhIGRheSBsZWZ0LgoKVGhlIHRpY2sgcmUtcmVhZHMgZWFjaCByb3cncyBkZWFkbGluZSBub3cgYW5kIHJlYnVpbGRzIG9ubHkgdGhlIHJvdyB3aG9zZSBzaWRlIGNoYW5nZWQsIHB1dHRpbmcgaXQgYXQgdGhlIHRvcCBvZiB0aGUKbGlzdCBpdCBiZWxvbmdzIHRvIGFuZCBkcm9wcGluZyB0aGUgIk5vdGhpbmcgaXMgZHVlIiBsaW5lIHdoZW4gb25lIGFycml2ZXMuIEV2ZXJ5IG90aGVyIHJvdyBrZWVwcyBpdHMgbm9kZS4gVGhlIGd1YXJkCmNoZWNrcyBleGFjdGx5IHRoYXQ6IGl0IG1hcmtzIHRoZSB1bnRvdWNoZWQgcm93IG9uIHRoZSBET00gbm9kZSBpdHNlbGYsIGFuZCBhZnRlciB0aGUgbW92ZSBpdCByZXF1aXJlcyB0aGUgc2FtZSBub2RlLCB0aGUKc2FtZSB0ZXh0LCBhbmQgdGhlIG1vdmVkIHJvdyBjYXJyeWluZyBQbGF5IGFuZCBubyBkYXlzIGxlZnQuIFJlZC1maXJzdDogd2l0aCB0aGUgcmVnaXN0cnkgcHVzaCByZW1vdmVkIHRoZSByb3cgc3RheWVkCnVuZGVyICJDb21pbmcgdXAiIHdpdGggbm8gUGxheS4KCk5vdCBjb3ZlcmVkOiBhIHJvdyBsZWF2aW5nICJEdWUgbm93IiAob25seSAiUmV2aWV3ZWQiIGRvZXMgdGhhdCwgYW5kIGl0IHJlcGFpbnRzIHRoZSB3aG9sZSBjYXJkIGFscmVhZHkpLCBhbmQgYSByZWFsCmJhY2tncm91bmRlZCBicm93c2VyLgo='
LAUNCH_B64 = 'IyMgUm91bmQgMTM4NTAgKHc5KTogc3RhcnQgdGhlIGxhbmRpbmcgb24gYSBmcmVzaCBib290LCBub3QgYXQgYSByb3VuZCBtaW51dGUKCk1lYXN1cmVkIG9uIDIwMjYtMTItMjQ6IGluc2lkZSBvbmUgaG91ciwgdGhyZWUgbGFuZGluZ3Mgb2YgdGhlIHNhbWUgcm91bmQgd2VyZSByZWZ1c2VkIG9yIGN1dCwgYW5kIHRoZSBvbmUgdGhhdCBmaW5pc2hlZAp3YXMgbGF1bmNoZWQgc2Vjb25kcyBhZnRlciB0aGUgYm94IHJlc3RhcnRlZCwgd2l0aCB0aGUgd2hvbGUgaW50ZXJ2YWwgYWhlYWQgb2YgaXQuIEEgcnVuIHN0YXJ0ZWQgYXQgYSBmaXhlZCBtaW51dGUgaXMgYQpiZXQgb24gd2hlbiB0aGUgbmV4dCByZXN0YXJ0IGxhbmRzOyBhIHJ1biBzdGFydGVkIGp1c3QgYWZ0ZXIgb25lIGlzIGEgYmV0IG9uIG5vdGhpbmcuCgpTbyByZWFkIC9wcm9jL3VwdGltZSBiZWZvcmUgbGF1bmNoaW5nLiBVbmRlciBhYm91dCB0d28gbWludXRlcywgZ28gbm93IC0gdGhlIHNsb3QgaXMgYSBjb252ZW50aW9uLCB0aGUgYm9vdCBpcyBhIGZhY3QuClBhc3QgdHdlbnR5IG1pbnV0ZXMsIGV4cGVjdCB0aGUgcmlzayBhbmQgc2F5IHNvIHdoZW4geW91IHJlcG9ydCBpdC4gQW5kIGFmdGVyIGEgcnVuIHN0b3BzLCByZWFkIGdpdCBmb3Igd2hhdCBzdXJ2aXZlZAoodGhlIGJyYW5jaCBzaGEsIGFueSBvcGVuIFBSLCB0aGUgdmVyc2lvbiByZWYpIHJhdGhlciB0aGFuIHRoZSBsb2cgYWxvbmU6IGEgbGFuZGluZyBjYW4gZGllIGluIGl0cyBvd24gY29kZSBhbmQgbG9vawpleGFjdGx5IGxpa2UgYSBjdXQuCg=='

OLD_ROW = "var e=rv[id],r=document.createElement('div');r.className='rv-row';"
NEW_ROW = ("var e=rv[id],r=document.createElement('div');r.className='rv-row';\n"
           "    r.dataset.rvid13850=id;r.dataset.rvdue13850=due?'1':'0';   // Round 13850 (w9-notes): the row knows which side it was built for")

ANCHOR = '  if(window.__vpAgePaint13763)window.__vpAgePaint13763.push(rvAges13796);\n'

PAINTER = (
 '  // Round 13850 (w9-notes): a row whose deadline passed while the page was open stayed under "Coming up" with a "in 1\n'
 '  // day" and no Play, because the two lists were built once. The tick re-reads each row\'s deadline and rebuilds only\n'
 '  // the row whose side changed - the rest keep their nodes, so nothing moves under a finger and the list does not flash.\n'
 '  function rvDueCheck13850(){\n'
 '    var els=document.querySelectorAll(\'[data-rvid13850]\'),moved=false;\n'
 '    for(var i=0;i<els.length;i++){\n'
 '      var el=els[i],id=el.dataset.rvid13850,e=rv[id];\n'
 '      if(!e||typeof e.d!==\'number\')continue;\n'
 '      var dueNow=e.d<=Date.now();\n'
 '      if(dueNow===(el.dataset.rvdue13850===\'1\'))continue;\n'
 '      var fresh=row(id,dueNow);\n'
 '      if(el.parentNode)el.parentNode.removeChild(el);\n'
 '      if(dueNow){var D=$(\'rvDue\');if(D)D.insertBefore(fresh,D.firstChild);}else{var NX=$(\'rvNext\');if(NX)NX.appendChild(fresh);}\n'
 '      moved=true;\n'
 '    }\n'
 '    if(!moved)return;\n'
 '    var D2=$(\'rvDue\'),N2=$(\'rvNext\'),anyDue=D2?!!D2.querySelector(\'[data-rvid13850]\'):false;\n'
 '    if(D2){var h=D2.querySelector(\'.hint\');if(h&&anyDue)D2.removeChild(h);}\n'
 '    $(\'rvNextH\').hidden=!(N2&&N2.querySelector(\'[data-rvid13850]\'));\n'
 '  }\n'
 '  if(window.__vpAgePaint13763)window.__vpAgePaint13763.push(rvDueCheck13850);\n')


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
    assert s.count(OLD_ROW) == 1, s.count(OLD_ROW)
    s = s.replace(OLD_ROW, NEW_ROW, 1)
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
    if 'start the landing on a fresh boot' not in launch:
        if not launch.endswith('\n'):
            launch += '\n'
        write('docs/lane-notes/launching.md', launch + base64.b64decode(LAUNCH_B64).decode('utf-8'))

    idx = read('docs/lane-notes.md')
    idx = idx.replace('moments-notes-lyrics.md) | 115 |', 'moments-notes-lyrics.md) | 116 |', 1)
    idx = idx.replace('launching.md) | 32 |', 'launching.md) | 33 |', 1)
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % rows_sum(idx), idx, count=1)
    write('docs/lane-notes.md', idx)

    nums = 'rounds/NUMBERS.md'
    rows = read(nums)
    row = '| %s | w9-notes | 2026-12-24 | Round %s (w9): a review row that comes due moves to Due now |' % (N, N)
    if '| %s |' % N not in rows:
        if not rows.endswith('\n'):
            rows += '\n'
        write(nums, rows + row + '\n')
    print('applied round %s onto %s' % (N, old))
