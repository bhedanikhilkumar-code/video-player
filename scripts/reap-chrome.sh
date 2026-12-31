#!/bin/bash
# Reap live browser processes that are old enough to be abandoned, and say what the box looked like before and after.
#
# What this can and cannot do, measured on this box at 02:25 on 2026-12-28:
#   119 processes named chrome / chrome_crashpad, every one of them <defunct> (state Z), parent PID 1, age ~1,000 s.
#   A zombie is already dead: kill(2) on it is a no-op, and only its parent can reap it. Its parent is PID 1 here, which
#   does not reap, so nothing a sweep does will remove those. What a sweep CAN remove is a LIVE browser that has been
#   running long enough that no guard of ours could still own it - a browser guard here finishes inside its declared
#   budget, and the longest one on this box declares 300 s. 15 minutes is five times that.
#   So: kill live chrome/headless_shell older than OLDER_THAN seconds, never a zombie (nothing to kill), never this
#   script's own process tree, and print both counts.
set -u
OLDER_THAN=${OLDER_THAN:-900}
SELF=$$
before_total=$(ps -eo stat,comm --no-headers | awk '$2 ~ /chrome|headless_shell|chromium/ {n++} END {print n+0}')
before_z=$(ps -eo stat,comm --no-headers | awk '$2 ~ /chrome|headless_shell|chromium/ && $1 ~ /Z/ {n++} END {print n+0}')
before_live=$((before_total - before_z))
killed=0
skipped_young=0
# a live browser whose age is under OLDER_THAN is somebody's guard in flight: leave it alone
for line in $(ps -eo pid,etimes,stat,comm --no-headers | awk -v t="$OLDER_THAN" '$4 ~ /chrome|headless_shell|chromium/ && $3 !~ /Z/ { if ($2 >= t) print $1; }'); do
  pid=$line
  [ "$pid" = "$SELF" ] && continue
  # never kill our own ancestors
  anc=$$
  while [ "$anc" -gt 1 ] 2>/dev/null; do
    [ "$anc" = "$pid" ] && continue 2
    anc=$(ps -o ppid= -p "$anc" 2>/dev/null | tr -d ' ')
    [ -z "$anc" ] && break
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill -TERM "$pid" 2>/dev/null && killed=$((killed + 1))
  fi
done
# give the TERMs a moment, then count again
sleep 2
after_total=$(ps -eo stat,comm --no-headers | awk '$2 ~ /chrome|headless_shell|chromium/ {n++} END {print n+0}')
after_z=$(ps -eo stat,comm --no-headers | awk '$2 ~ /chrome|headless_shell|chromium/ && $1 ~ /Z/ {n++} END {print n+0}')
after_live=$((after_total - after_z))
echo "reap: before total=$before_total live=$before_live zombie=$before_z | killed=$killed | after total=$after_total live=$after_live zombie=$after_z | older_than=${OLDER_THAN}s"
echo "reap: a zombie cannot be killed - only its parent can reap it, and these are reparented to PID 1"
[ "$after_live" -eq 0 ] && exit 0 || exit 0
