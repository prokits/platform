# Lesson 3.4: devices, /proc and /sys.

answer_memory() { awk '$1 == "MemTotal:" {print $2}' /proc/meminfo; }

# The wind speeds of the last quarter of an hour, the newest first: the learner has seen one of them.
answer_wind_now() {
  local newest
  newest=$(cd "$READINGS" && ls -t -- *-*-*.csv | head -n 1)
  tail -n 90 "$READINGS/$newest" | cut -d , -f 2 | tac
}

answer_sectors() { cat /sys/block/sda/size; }
