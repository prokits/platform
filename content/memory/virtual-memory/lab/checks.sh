answer_pages() { echo $((60 * 1024 * 1024 / 4096)); }
# The proportional share of the learner's own shell: the newest bash that belongs to a terminal. It moves a little, so the lesson has a tolerance.
answer_pss() {
  local pid
  for pid in $(pgrep -u "$L" -x bash); do awk '$1 == "Pss:" { print $2 }' "/proc/$pid/smaps_rollup" 2> /dev/null; done
}
