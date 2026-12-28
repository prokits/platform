# after: systemd/writing-a-service systemd/the-journal
# The disk is full again. A service that tomas started has a log open, and somebody has deleted the log. This happens only
# once, and not on a machine where the work of this lesson is done: leaves.sh sets the same mark.
mark=/var/lib/course/disk-space
backups=(/var/backups/station/station-*.tar.gz)
if [[ ! -e $mark ]] && ((${#backups[@]} > 7)); then
  # 180 MB, or less if earlier lessons have left less room. The collector must be able to go on.
  free=$(df --output=avail -B 1M / | tail -n 1)
  size=$((free - 20 < 180 ? free - 20 : 180))
  if ((size > 50)); then
    systemd-run --quiet --unit=sensor-debug --description="Sensor debug log (tomas)" /bin/sh -c "
      exec 3> /var/log/sensor-debug.log
      fallocate -l ${size}M /var/log/sensor-debug.log
      rm /var/log/sensor-debug.log
      exec sleep infinity"
    wait_for 5 pgrep -f 'sleep infinity'
  fi
  mkdir -p "${mark%/*}" && touch $mark
fi
true
