answer_available() {
  free -m | awk '/^Mem:/ {print $7}'
}

answer_cpu() {
  ps -eo pid=,time= --sort=-time |
    awk 'NR == 1 {most = $2} $2 == most {print $1}'
}
