answer_memory() {
  awk '$1 == "MemTotal:" {print $2}' /proc/meminfo
}

answer_sectors() {
  cat /sys/block/sda/size
}
