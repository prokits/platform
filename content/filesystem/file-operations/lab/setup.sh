# Lab 3.2. ~/incoming: nine exports, one or two hours of readings each, two older ones, three that were never finished, and a note.
# The originals are built here first, where only root can read them, so that the checks have something to compare with.

originals=/usr/local/lib/course/items/filesystem/file-operations/originals

# export_day NAME DAY FROM LINES TIME: the header and LINES readings of DAY, as they would be if saved at TIME.
export_day() {
  local day=$READINGS/$2.csv
  { head -n 1 "$day"; tail -n "+$3" "$day" | head -n "$4"; } 2>/dev/null > "$originals/$1"
  touch -d "$5" "$originals/$1"
}

if [ ! -f "$originals/.handover.txt" ]; then
  rm -rf "$originals" && mkdir -p -m 700 "$originals" && mkdir "$originals/older"
  export_day older/gull-2026-11-30.csv 2026-11-30 2162 360 '2026-12-01 09:12:40'
  export_day older/gull-2026-12-01.csv 2026-12-01 2162 360 '2026-12-02 09:10:05'
  export_day 'gull 2026-12-08 gale.csv' 2026-12-08 5042 720 '2026-12-09 08:31:17'
  export_day 'gull 2026-12-20 gale.csv' 2026-12-20 2 720 '2026-12-20 11:47:52'
  export_day gull-2026-12-21.csv 2026-12-21 2162 360 '2026-12-22 09:08:33'
  export_day gull-2026-12-22.csv 2026-12-22 2162 360 '2026-12-23 09:15:20'
  export_day gull-2026-12-23.csv 2026-12-23 2162 360 '2026-12-24 09:02:11'
  export_day gull-2026-12-24.csv 2026-12-24 2162 360 '2026-12-25 10:26:48'
  export_day gull-2026-12-25.csv 2026-12-25 2162 360 '2026-12-26 09:40:02'
  export_day gull-2026-12-26.csv 2026-12-26 2162 360 '2026-12-27 09:21:56'
  export_day gull-2026-12-27.csv 2026-12-27 2162 360 '2026-12-28 09:05:14'

  # Three exports that were cut off in the middle of a line.
  for part in 24:5210:'2026-12-25 10:25:31' 26:9044:'2026-12-27 09:20:03' 27:1377:'2026-12-28 09:04:29'; do
    IFS=: read -r day bytes when <<< "$part"
    head -c "$bytes" "$originals/gull-2026-12-$day.csv" > "$originals/gull-2026-12-$day.tmp"
    touch -d "$when" "$originals/gull-2026-12-$day.tmp"
  done

  cat > "$originals/.handover.txt" << 'NOTE'
Handover notes for gull                          pat, 27 November 2026

Starting
  Both station programs are started from my crontab, at boot and only
  then. If one of them stops, nothing starts it again.
  To see the lines:  sudo crontab -l -u pat

Backup
  /usr/local/sbin/station-backup is the script. cron runs it as root
  at 03:00, from the file /etc/cron.d/station-backup.
  The results are in /var/backups/station.
  I have never tried to restore one.

Settings
  /etc/station/station.conf, for both programs. They read it when they
  start.
NOTE
  touch -d '2026-11-27 16:31:08' "$originals/.handover.txt"
fi

# The learner's copy, made once. After that it is theirs, whatever they have done with it.
if [ ! -e "$HOME_L/incoming" ]; then
  cp -a "$originals" "$HOME_L/incoming"
  chmod 755 "$HOME_L/incoming"
  chown -R "$L:$L" "$HOME_L/incoming"
fi
