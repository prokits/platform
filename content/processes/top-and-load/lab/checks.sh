# Lesson 6.5: the load average, the memory and top.

answer_available() {
  free -m | awk '/^Mem:/ {print $7}'
}

answer_cpu() {
  # ps shows whole seconds, so several processes can share the first place.
  ps -eo pid=,time= --sort=-time |
    awk 'NR == 1 {most = $2} $2 == most {print $1}'
}
