# Lesson 6.1: processes and the process tree.

answer_parent() {
  ps -o ppid= -p "$(pidof station-api)" | awk '{print $1}'
}

answer_memory() {
  ps -o rss= -p "$(pidof station-api)" | awk '{print $1}'
}
