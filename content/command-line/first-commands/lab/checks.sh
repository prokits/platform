# Lesson 1.1: commands, options and the manual.

answer_who_set_up() { echo pat; }

answer_config_size() { stat -c %s /etc/hostname; }

answer_sort_by_time() { printf '%s\n' -t --sort=time 'ls -t' 'ls --sort=time'; }

# The wind of the last fifteen minutes, the newest first: the sensor goes on while the learner reads.
answer_wind() {
  local newest
  newest=$(cd "$READINGS" && ls -t -- *-*-*.csv | head -n 1)
  tail -n 90 "$READINGS/$newest" | cut -d , -f 2 | tac
}
