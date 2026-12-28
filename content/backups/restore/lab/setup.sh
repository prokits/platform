# after: networking/dns networking/ports-and-sockets ssh/ssh-basics ssh/ssh-keys web-and-tls/nginx web-and-tls/https backups/tar-and-rsync backups/restic
# once: /var/lib/course/restore/begun
# on: desk
[ -d "$HOME_L" ]
# on: gull
# A bad day, announced on the page. It happens once: whoever comes back finds what they have repaired so far.
#
#   3 January 03:00   a backup, all is well
#   4 January 03:00   a backup, all is well
#   4 January 16:20   the site of nginx gets a directory that does not exist
#   5 January 03:00   a backup, with that mistake in it
#   5 January 11:05   a good change: the address of the webcam in /etc/hosts
#   today             station.conf and /srv/team are deleted, and the readings of the storm are overwritten with zeros
#
# What was there before is kept in $mark for the check, with owners, modes, times and ACLs.
mark=/var/lib/course/restore
site=/etc/nginx/sites-available/station
storm=$READINGS/2026-12-08.csv
settings() { (set -a; . /root/restic.env; set +a; "$@" < /dev/null); }

# night DAY: a backup at three in the morning. The file of that day had only three hours in it, and later ones did not exist.
# The short file lies over the real one for this one process and its children. Nobody else sees it, and nothing is written.
night() {
  local day=$1 short=/run/course-night later file
  later=()
  for file in "$READINGS"/20??-??-??.csv; do [[ ${file##*/} > $day.csv ]] && later+=(-e "$file"); done
  awk -F, -v end="${day}T03:00:00Z" 'NR == 1 || $1 <= end' "$READINGS/$day.csv" > $short
  chown station:station $short
  chmod 644 $short
  touch -d "$day 03:00" $short
  settings unshare -m bash -c 'mount --bind "$1" "$2" && shift 2 && exec restic backup -q "$@"' - \
    $short "$READINGS/$day.csv" --time "$day 03:00:00" "${later[@]}" /etc /srv/team /var/lib/station
}

if [[ ! -e $mark/begun ]]; then
  umask 022
  rm -rf $mark
  mkdir -p -m 700 $mark
  old=$(settings restic snapshots --json | jq -r '.[].id') || { echo "The repository of 15.3 does not open."; exit 1; }
  touch -d '2026-12-29 10:02' $site
  touch -d '2026-12-30 09:12' /srv/team/* /srv/team
  cp -a --parents /etc/station/station.conf $site $storm /srv/team $mark/
  cp /etc/hosts $mark/hosts

  { night 2027-01-03 && night 2027-01-04; } || { echo "A backup failed."; exit 1; }
  sed -i -E '0,/^([[:space:]]*root[[:space:]]+)[^;]+;/s//\1\/var\/www\/weather;/' $site
  touch -d '2027-01-04 16:20' $site ${site%/*}
  systemctl reload nginx
  night 2027-01-05 || { echo "The backup of last night failed."; exit 1; }
  # Only these three are left, so that `latest` is last night's.
  settings restic forget -q $old

  printf '10.20.0.20\twebcam\n' >> /etc/hosts
  touch -d '2027-01-05 11:05' /etc/hosts
  time=$(stat -c %Y $storm) size=$(stat -c %s $storm)
  head -c "$size" /dev/zero 1<> $storm
  touch -d "@$time" $storm
  rm -r /etc/station/station.conf /srv/team
  systemctl restart --no-block station-api
  wc -l < "$READINGS/$(today).csv" > $mark/today
  touch $mark/begun
fi
true
