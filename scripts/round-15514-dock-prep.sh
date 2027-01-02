#!/bin/sh
# Round <N> (w16): the dock measured the docked local video's own box to decide whether to stay docked, and a docked
# local file paints its box where the dock sits - so the dock's own position read as "the player is on screen" and the
# next scroll event undocked it. It now measures the player's place in the page (#lpFullWrap), which stays put while the video is docked.
# Idempotent: reads VP_NUM for the round number, VP_BASE for the base, and prints the plan lines land.py reads.
set -e
cd "${VP_REPO:-$(dirname "$0")/..}"
N="${VP_NUM:?set VP_NUM}"
BASE="${VP_BASE:-$(git rev-parse origin/main)}"
git reset --hard --quiet "$BASE"
for f in app-1.*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
GUARD="tests/round$N-mini-dock-stays-docked.browser.cjs"
python3 - "$N" "$GUARD" <<'PYDOCK'
import base64, glob, sys

num, guard_path = sys.argv[1], sys.argv[2]

PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiA3NSBzIC0gaXQgYm9vdHMgdGhlIHBhZ2UsIHNjcm9sbHMgcGFzdCB0aGUgcGxheWVyIHRvIGRvY2sgaXQsIGFuZCBzZXR0bGVzIHR3aWNlOyBhIDUgcyBkZWZhdWx0IGlzIGZhciB0b28gc2hvcnQuCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZE5VTS1taW5pLWRvY2stc3RheXMtZG9ja2VkLmJyb3dzZXIuY2pzCi8vIFJvdW5kIE5VTSAodzE2KTogdGhlIGRvY2sgbWVhc3VyZWQgdGhlIGxvY2FsIHZpZGVvJ3Mgb3duIGJveCB0byBkZWNpZGUgd2hldGhlciB0byBzdGF5IGRvY2tlZCwgYnV0IGEgZG9ja2VkIGxvY2FsIGZpbGUKLy8gcGFpbnRzIGl0cyBib3ggd2hlcmUgdGhlIGRvY2sgc2l0cyAtIHNvIHRoZSBkb2NrJ3Mgb3duIHBvc2l0aW9uIHJlYWQgYXMgInRoZSBwbGF5ZXIgaXMgb24gc2NyZWVuIiBhbmQgdGhlIG5leHQgc2Nyb2xsCi8vIGV2ZW50IHVuZG9ja2VkIGl0LiBBIG9uZS1waXhlbCBzY3JvbGwgdG9vayB0aGUgZG9jayBhd2F5LCBhbmQgcHJlc3NpbmcgTXV0ZSAod2hpY2ggbnVkZ2VzIHRoZSBwYWdlKSBkaWQgdGhlIHNhbWUgYW5kCi8vIGRyb3BwZWQga2V5Ym9hcmQgZm9jdXMgdG8gdGhlIHBhZ2UgYm9keS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGZpeHR1cmUgPSByZXF1aXJlKCcuL3JvdW5kNTQ4LXZpZGVvLWZpeHR1cmUuY2pzJyk7CgpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgYmFzZSA9IGZpeHR1cmUoKTsKICBjb25zdCBtayA9IChuYW1lKSA9PiAoeyBuYW1lLCBtaW1lVHlwZTogYmFzZS5taW1lVHlwZSwgYnVmZmVyOiBiYXNlLmJ1ZmZlciB9KTsKCiAgY29uc3QgZG9jayA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdwbGF5ZXJEb2NrJyk7CiAgICBjb25zdCB2ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xwVmlkZW8nKTsKICAgIGNvbnN0IHIgPSB2ID8gdi5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSA6IG51bGw7CiAgICBjb25zdCBhID0gZG9jdW1lbnQuYWN0aXZlRWxlbWVudDsKICAgIHJldHVybiB7CiAgICAgIG1pbmk6ICEhZCAmJiBkLmNsYXNzTGlzdC5jb250YWlucygnaXMtbWluaScpLAogICAgICB2aWRlb0JvdHRvbTogciA/IE1hdGgucm91bmQoci5ib3R0b20pIDogbnVsbCwKICAgICAgYWN0aXZlOiAoYSAmJiAoYS5pZCB8fCBhLnRhZ05hbWUpKSB8fCAnbm9uZScsCiAgICAgIG11dGVMYWJlbDogKGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtaW5pTXV0ZScpIHx8IHt9KS5nZXRBdHRyaWJ1dGUgPyBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbWluaU11dGUnKS5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSA6IG51bGwsCiAgICB9OwogIH0pOwoKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC5sb2NhdG9yKCcjbHBGaWxlJykuc2V0SW5wdXRGaWxlcyhbbWsoJ2EubXA0JyksIG1rKCdiLm1wNCcpXSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93LmxwVmlkZW8gJiYgbHBWaWRlby5yZWFkeVN0YXRlID49IDIsIG51bGwsIHsgdGltZW91dDogNjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwoKICBjb25zdCB0b3AgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdscFZpZGVvJykuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkudG9wICsgd2luZG93LnNjcm9sbFkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKHkpID0+IHdpbmRvdy5zY3JvbGxUbygwLCB5ICsgMTIwMCksIHRvcCk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BsYXllckRvY2snKS5jbGFzc0xpc3QuY29udGFpbnMoJ2lzLW1pbmknKSwgbnVsbCwgeyB0aW1lb3V0OiA4MDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNjAwKTsKICBjb25zdCBkb2NrZWQgPSBhd2FpdCBkb2NrKCk7CiAgYXNzZXJ0Lm9rKGRvY2tlZC5taW5pLCAndGhlIGRvY2sgY29tZXMgdXAgb25jZSB0aGUgcGxheWVyIGlzIHNjcm9sbGVkIHBhc3QsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoZG9ja2VkKSk7CgogIC8vIG9uZSBwaXhlbCBvZiBzY3JvbGwgbXVzdCBub3QgdGFrZSBpdCBhd2F5CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB3aW5kb3cuc2Nyb2xsQnkoMCwgMSkpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNzAwKTsKICBjb25zdCBhZnRlclNjcm9sbCA9IGF3YWl0IGRvY2soKTsKICBhc3NlcnQub2soYWZ0ZXJTY3JvbGwubWluaSwgJ3RoZSBkb2NrIHN0YXlzIGRvY2tlZCB0aHJvdWdoIGEgb25lLXBpeGVsIHNjcm9sbCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlclNjcm9sbCkpOwoKICAvLyBhbmQgdGhlIG11dGUgY2hpcCBrZWVwcyBib3RoIHRoZSBkb2NrIGFuZCB0aGUga2V5Ym9hcmQgZm9jdXMKICBjb25zdCByZWFkeSA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21pbmlNdXRlJyk7IGlmICghZSkgcmV0dXJuIGZhbHNlOyBlLmZvY3VzKCk7IHJldHVybiBkb2N1bWVudC5hY3RpdmVFbGVtZW50ID09PSBlOyB9KTsKICBhc3NlcnQub2socmVhZHksICd0aGUgZG9jayBoYXMgYSBtdXRlIGNoaXAgdGhhdCB0YWtlcyBmb2N1cycpOwogIGF3YWl0IHAua2V5Ym9hcmQucHJlc3MoJ0VudGVyJyk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4geyBjb25zdCBlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21pbmlNdXRlJyk7IHJldHVybiAhIWUgJiYgL1VubXV0ZS8udGVzdChlLmdldEF0dHJpYnV0ZSgnYXJpYS1sYWJlbCcpIHx8ICcnKTsgfSwgbnVsbCwgeyB0aW1lb3V0OiAxNTAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDcwMCk7CiAgY29uc3QgYWZ0ZXJNdXRlID0gYXdhaXQgZG9jaygpOwogIGFzc2VydC5vayhhZnRlck11dGUubWluaSwgJ3RoZSBkb2NrIGlzIHN0aWxsIGRvY2tlZCBhZnRlciBNdXRlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyTXV0ZSkpOwogIGFzc2VydC5lcXVhbChhZnRlck11dGUuYWN0aXZlLCAnbWluaU11dGUnLCAnYW5kIGtleWJvYXJkIGZvY3VzIGlzIHN0aWxsIG9uIHRoZSBtdXRlIGNoaXAsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXJNdXRlKSk7CgogIC8vIHRoZSBuZXh0IFRhYiBzdGF5cyBpbnNpZGUgdGhlIGRvY2sgaW5zdGVhZCBvZiByZXN0YXJ0aW5nIGF0IHRoZSB0b3Agb2YgdGhlIHBhZ2UKICBhd2FpdCBwLmtleWJvYXJkLnByZXNzKCdUYWInKTsKICBjb25zdCBuZXh0ID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IGEgPSBkb2N1bWVudC5hY3RpdmVFbGVtZW50OyBjb25zdCBkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BsYXllckRvY2snKTsgcmV0dXJuIHsgYWN0aXZlOiAoYSAmJiAoYS5pZCB8fCBhLnRhZ05hbWUpKSB8fCAnbm9uZScsIGluRG9jazogISEoZCAmJiBhICYmIGQuY29udGFpbnMoYSkpIH07IH0pOwogIGFzc2VydC5vayhuZXh0LmluRG9jaywgJ3RoZSBuZXh0IFRhYiBzdGF5cyBpbnNpZGUgdGhlIGRvY2ssIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkobmV4dCkpOwoKICAvLyBhbmQgaXQgaXMgc3RpbGwgYSBkb2NrLCBub3QgYSBwaW5uZWQgcGFuZWw6IGJhY2sgYXQgdGhlIHBsYXllciBpdCBsZWF2ZXMgYWdhaW4KICBhd2FpdCBwLmV2YWx1YXRlKCh5KSA9PiB3aW5kb3cuc2Nyb2xsVG8oMCwgTWF0aC5tYXgoMCwgeSAtIDMwMCkpLCB0b3ApOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+ICFkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGxheWVyRG9jaycpLmNsYXNzTGlzdC5jb250YWlucygnaXMtbWluaScpLCBudWxsLCB7IHRpbWVvdXQ6IDgwMDAgfSk7CiAgY29uc3QgZ29uZSA9IGF3YWl0IGRvY2soKTsKICBhc3NlcnQub2soIWdvbmUubWluaSwgJ3RoZSBkb2NrIGxlYXZlcyBhZ2FpbiBvbmNlIHRoZSBwbGF5ZXIgaXMgYmFjayBvbiBzY3JlZW4sIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoZ29uZSkpOwoKICBjb25zb2xlLmxvZygnUEFTUyByb3VuZE5VTTogdGhlIGRvY2sgc3RheXMgZG9ja2VkIHRocm91Z2ggYSBvbmUtcGl4ZWwgc2Nyb2xsIGFuZCB0aHJvdWdoIE11dGUsIGtleWJvYXJkIGZvY3VzIHN0YXlzIG9uIHRoZSBtdXRlIGNoaXAsIGFuZCB0aGUgZG9jayBsZWF2ZXMgYWdhaW4gYXQgdGhlIHBsYXllcicpOwp9KTsK"
open(guard_path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + guard_path)

OLD = ("var rect = (localW16 && lvW16) ? lvW16.getBoundingClientRect() : playerSlot.getBoundingClientRect();")
NEW = ("/* Round " + num + " (w16): this measured the local video's own box, and a docked local file paints that box where the\n"
       "       dock sits - so the dock read its own position as the player still being on screen and the next scroll event took it\n"
       "       away. The player's slot keeps the player's place in the page, so that is what the dock measures. */\n"
       "    var rect = localW16 ? ($(\"lpFullWrap\") || lvW16).getBoundingClientRect() : playerSlot.getBoundingClientRect();")

bundles = sorted(glob.glob("app-1.*.js"))
if len(bundles) != 1:
    raise SystemExit("prep: expected one app-1 bundle, found " + str(len(bundles)))
path = bundles[0]
src = open(path, encoding="utf-8").read()
if NEW in src:
    print("prep: the fix is already in " + path)
elif OLD in src:
    open(path, "w", encoding="utf-8").write(src.replace(OLD, NEW))
    print("prep: patched " + path)
else:
    raise SystemExit("prep: neither the old nor the new measurement is in " + path)
PYDOCK
for f in app-1.*.js; do git ls-files --error-unmatch "$f" >/dev/null 2>&1 || rm -f "$f"; done
OLD=$(git ls-files 'app-1.*.js')
node scripts/vp-relink.cjs "$OLD" >/dev/null
NEW=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
python3 scripts/mkpatch.py "/tmp/module-$N-dock.py" "$BASE" index.html "$NEW" "$OLD" scripts/bundles.manifest "$GUARD" "scripts/round-$N-dock-prep.sh" >/dev/null
printf 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$(git show HEAD:rounds/NUMBERS.md | sha256sum | cut -d' ' -f1)" >> "/tmp/module-$N-dock.py"
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest $GUARD scripts/round-$N-dock-prep.sh"
echo "delete $OLD"
echo "patch /tmp/module-$N-dock.py"
