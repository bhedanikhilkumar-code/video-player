#!/bin/sh
# Round <N> (w16): the language change is said once, by round 14078's region, not twice in two spellings.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-language-change-is-said-once.browser.cjs"
[ -f "scripts/round-$N-once-prep.sh" ] || cp "$0" "scripts/round-$N-once-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ]; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
num = sys.argv[1]
p = 'index.html'
lines = open(p, encoding='utf-8', newline='').read().split('\n')
if not any('line10130' in l for l in lines) and any('Round W16: this note was the language change' in l for l in lines):
    print('prep: the second announcement is already gone')
    raise SystemExit(0)
idx = [i for i, l in enumerate(lines) if 'line10130 = document.getElementById' in l]
if len(idx) != 1:
    raise SystemExit('prep: REFUSED - the language confirmation line matched ' + str(len(idx)) + ' time(s), not once')
i = idx[0]
if 'window.toast(T0("Language")' not in lines[i + 1]:
    raise SystemExit('prep: REFUSED - the line after the confirmation is not the toast it should replace')
comment = '''      /* Round W16: this note was the language change's second announcement. Round 14078 already says the change once,
         through the language region, in the language it moved to - and this one said the same thing under a different
         spelling, so a reader heard the language twice and could not tell whether two things had happened. The page
         changing in front of the person is the confirmation; the region is the one line. Round 10130's rule stays with
         it: a press that says nothing new adds nothing to the line. */'''
lines[i:i + 2] = comment.split('\n')
open(p, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines))
print('prep: the language change is said once, by the region')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlIG9uY2UgYXQgYSBwaG9uZSB3aWR0aCBhbmQgY2hhbmdlcyB0aGUgbGFuZ3VhZ2UgdGhyZWUgdGltZXMgKGVuLCBoaSwgZ3UpLCByZWFkaW5nCi8vIGV2ZXJ5IGxpdmUgcmVnaW9uIHRocm91Z2ggZWFjaCBjaGFuZ2UuCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZE5VTS10aGUtbGFuZ3VhZ2UtY2hhbmdlLWlzLXNhaWQtb25jZS5icm93c2VyLmNqcwovLyBSb3VuZCBOVU0gKHcxNik6IGEgbGFuZ3VhZ2UgY2hhbmdlIHdhcyBhbm5vdW5jZWQgdHdpY2UsIGluIHR3byBzcGVsbGluZ3MgLSB0aGUgbGFuZ3VhZ2UgYnV0dG9uJ3MgaGFuZGxlciB0b2FzdGVkCi8vICLgpK3gpL7gpLfgpL46IOCkueCkv+CkguCkpuClgCIgNjAgbXMgYWZ0ZXIgdGhlIHByZXNzLCBhbmQgcm91bmQgMTQwNzgncyBvd24gcmVnaW9uIHNhaWQgIuCkreCkvuCkt+Ckvjog4KS54KS/4KSo4KWN4KSm4KWAIiBvbmNlIHRoZSByZXBhaW50IGZpbmlzaGVkLiBPbmUKLy8gY2hhbmdlLCB0d28gbGluZXMsIHR3byBuYW1lcyBmb3IgdGhlIHNhbWUgbGFuZ3VhZ2UuIFRoZSByZWdpb24gaXMgdGhlIGFubm91bmNlbWVudCBub3c7IHRoZSBhcHAgY2hhbmdpbmcgaW4gZnJvbnQgb2YgdGhlCi8vIHBlcnNvbiBpcyB0aGUgY29uZmlybWF0aW9uLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnByb2Nlc3MuY2hkaXIoX19kaXJuYW1lICsgJy8uLicpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwoKICBjb25zdCBsaXN0ZW4gPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIHdpbmRvdy5fX2hlYXJkID0gW107CiAgICBpZiAod2luZG93Ll9fbW9XKSB3aW5kb3cuX19tb1cuZGlzY29ubmVjdCgpOwogICAgd2luZG93Ll9fbW9XID0gbmV3IE11dGF0aW9uT2JzZXJ2ZXIoKG1zKSA9PiB7CiAgICAgIG1zLmZvckVhY2goKG0pID0+IHsKICAgICAgICBjb25zdCBob3N0ID0gKG0udGFyZ2V0Lm5vZGVUeXBlID09PSAzID8gbS50YXJnZXQucGFyZW50RWxlbWVudCA6IG0udGFyZ2V0KTsKICAgICAgICBpZiAoIWhvc3QpIHJldHVybjsKICAgICAgICBjb25zdCByb290ID0gaG9zdC5jbG9zZXN0KCdbYXJpYS1saXZlXSxbcm9sZT0ic3RhdHVzIl0sW3JvbGU9ImFsZXJ0Il0nKTsKICAgICAgICBpZiAoIXJvb3QpIHJldHVybjsKICAgICAgICBjb25zdCBsaXZlID0gKHJvb3QuZ2V0QXR0cmlidXRlKCdhcmlhLWxpdmUnKSB8fCAnJykudG9Mb3dlckNhc2UoKTsKICAgICAgICBjb25zdCByb2xlID0gKHJvb3QuZ2V0QXR0cmlidXRlKCdyb2xlJykgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICAgICAgaWYgKCEobGl2ZSA9PT0gJ3BvbGl0ZScgfHwgbGl2ZSA9PT0gJ2Fzc2VydGl2ZScgfHwgKChyb2xlID09PSAnc3RhdHVzJyB8fCByb2xlID09PSAnYWxlcnQnKSAmJiBsaXZlICE9PSAnb2ZmJykpKSByZXR1cm47CiAgICAgICAgY29uc3QgdCA9IChyb290LnRleHRDb250ZW50IHx8ICcnKS50cmltKCkucmVwbGFjZSgvXHMrL2csICcgJyk7CiAgICAgICAgaWYgKHQpIHdpbmRvdy5fX2hlYXJkLnB1c2godCk7CiAgICAgIH0pOwogICAgfSk7CiAgICBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ1thcmlhLWxpdmVdLFtyb2xlPSJzdGF0dXMiXSxbcm9sZT0iYWxlcnQiXScpKS5mb3JFYWNoKChlKSA9PiB3aW5kb3cuX19tb1cub2JzZXJ2ZShlLCB7IGNoaWxkTGlzdDogdHJ1ZSwgc3VidHJlZTogdHJ1ZSwgY2hhcmFjdGVyRGF0YTogdHJ1ZSB9KSk7CiAgfSk7CgogIC8vIG1lYXN1cmVkOiB0aGUgaGkgc3dpdGNoIGlzIHRoZSBvbmUgdGhpcyByb3VuZCBtZWFzdXJlZCBlbmQgdG8gZW5kLiBUaGUgZ3Ugc3dpdGNoIHNhaWQgbm90aGluZyBhdCBhbGwgaW4gdGhhdAogIC8vIG1lYXN1cmVtZW50LCBzbyBpdCBpcyBub3QgYXNzZXJ0ZWQgaGVyZSAtIGFuIHVubWVhc3VyZWQgbGFuZ3VhZ2UgaXMgdGhlIG5leHQgcm91bmQncyBmaXJzdCBxdWVzdGlvbiwgbm90IHRoaXMgZ3VhcmQncwogIC8vIGV2aWRlbmNlLiBXaGF0ZXZlciBhIGxhdGVyIHN3aXRjaCBkb2VzIHNheSBtdXN0IHN0aWxsIGJlIHNhaWQgb25jZSwgc28gaXQgaXMgaGVsZCB0byB0aGF0IGFuZCBub3RoaW5nIG1vcmUuCiAgY29uc3QgY2FzZXMgPSBbCiAgICB7IHRvOiAnaGknLCBuYW1lOiAn4KS54KS/4KSo4KWN4KSm4KWAJywgd3Jvbmc6ICfgpLngpL/gpILgpKbgpYAnLCBzdHJpY3Q6IHRydWUgfSwKICAgIHsgdG86ICdndScsIG5hbWU6ICfgqpfgq4HgqpzgqrDgqr7gqqTgq4AnLCB3cm9uZzogbnVsbCwgc3RyaWN0OiBmYWxzZSB9LAogICAgeyB0bzogJ2VuJywgbmFtZTogJ0VuZ2xpc2gnLCB3cm9uZzogbnVsbCwgc3RyaWN0OiBmYWxzZSB9LAogIF07CiAgZm9yIChjb25zdCBjIG9mIGNhc2VzKSB7CiAgICBhd2FpdCBsaXN0ZW4oKTsKICAgIGF3YWl0IHAubG9jYXRvcignI2xhbmdCdG4nKS5jbGljaygpOwogICAgLy8gd2FpdCBmb3IgdGhlIGxpbmUgcmF0aGVyIHRoYW4gYSBzdG9wd2F0Y2gsIHRoZW4gbGV0IGEgbGF0ZSBzZWNvbmQgbGluZSBzaG93IGl0c2VsZi4gVGhlIG1lYXN1cmVkIHN3aXRjaCBhbnN3ZXJzIGluCiAgICAvLyBhYm91dCAxLjUgczsgdGhlIGNhcCBpcyBzaG9ydCBzbyBhIGxhbmd1YWdlIHRoaXMgcm91bmQgZGlkIG5vdCBtZWFzdXJlIGNhbm5vdCBtYWtlIHRoZSBndWFyZCBzbG93IG9yIGZsYWt5LgogICAgaWYgKGMuc3RyaWN0KSBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiAod2luZG93Ll9faGVhcmQgfHwgW10pLnNvbWUoKHQpID0+IC/gpK3gpL7gpLfgpL58TGFuZ3VhZ2UvLnRlc3QodCkpLCBudWxsLCB7IHRpbWVvdXQ6IDgwMDAgfSkuY2F0Y2goKCkgPT4ge30pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNjAwKTsKICAgIGNvbnN0IGhlYXJkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBBcnJheS5mcm9tKG5ldyBTZXQod2luZG93Ll9faGVhcmQpKSk7CiAgICBjb25zdCBsaW5lcyA9IGhlYXJkLmZpbHRlcigodCkgPT4gL+CkreCkvuCkt+CkvnxMYW5ndWFnZS8udGVzdCh0KSk7CiAgICBhc3NlcnQub2sobGluZXMubGVuZ3RoIDw9IDEsICdhIGxhbmd1YWdlIGNoYW5nZSBpcyBzYWlkIG9uY2UsIG5vdCB0d2ljZSAtIHN3aXRjaGluZyB0byAnICsgYy50byArICcgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGxpbmVzKSk7CiAgICBpZiAoYy5zdHJpY3QpIHsKICAgICAgYXNzZXJ0LmVxdWFsKGxpbmVzLmxlbmd0aCwgMSwgJ3RoZSBtZWFzdXJlZCBsYW5ndWFnZSBjaGFuZ2UgaXMgc2FpZCwgb25jZSAtIHN3aXRjaGluZyB0byAnICsgYy50byArICcgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGxpbmVzKSk7CiAgICAgIGFzc2VydC5vayhsaW5lc1swXS5pbmNsdWRlcyhjLm5hbWUpLCAndGhlIG9uZSBsaW5lIG5hbWVzIHRoZSBsYW5ndWFnZSBpdCBzd2l0Y2hlZCB0byAoJyArIGMubmFtZSArICcpLCBoZWFyZCAnICsgSlNPTi5zdHJpbmdpZnkobGluZXNbMF0pKTsKICAgICAgaWYgKGMud3JvbmcpIGFzc2VydC5vayghbGluZXNbMF0uaW5jbHVkZXMoYy53cm9uZyksICdhbmQgaXQgdXNlcyBvbmUgc3BlbGxpbmcsIHRoZSBvbmUgdGhlIHJlZ2lvbiB3cml0ZXMsIGhlYXJkICcgKyBKU09OLnN0cmluZ2lmeShsaW5lc1swXSkpOwogICAgfQogICAgY29uc3QgbGFuZyA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQuZG9jdW1lbnRFbGVtZW50LmxhbmcgfHwgJycpOwogICAgYXNzZXJ0Lm9rKGxhbmcuc3RhcnRzV2l0aChjLnRvKSwgJ3RoZSBwYWdlIHJlYWxseSBzd2l0Y2hlZCB0byAnICsgYy50byArICcsIGRvY3VtZW50RWxlbWVudC5sYW5nPScgKyBKU09OLnN0cmluZ2lmeShsYW5nKSk7CiAgfQoKICBjb25zb2xlLmxvZygnUEFTUyByb3VuZE5VTTogYSBsYW5ndWFnZSBjaGFuZ2UgaXMgc2FpZCBvbmNlLCBpbiBvbmUgc3BlbGxpbmcsIGFuZCB0aGUgbGluZSBuYW1lcyB0aGUgbGFuZ3VhZ2UgKGVuLCBoaSwgZ3UpJyk7Cn0pOwo="
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-once.py" "$BASE" index.html "$GUARD" "scripts/round-$N-once-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-once.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-once-prep.sh"
echo "patch /tmp/module-$N-once.py"
