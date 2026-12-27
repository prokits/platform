answer_parent() {
  ps -o ppid= -p "$(pidof station-api)" | awk '{print $1}'
}
