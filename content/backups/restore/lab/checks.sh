# What the machine had before the bad day is kept in $KEPT (setup.sh). So the check compares, and accepts every way back.
KEPT=/var/lib/course/restore
STORM=$READINGS/2026-12-08.csv
SITE=/etc/nginx/sites-available/station

# Owner, group, mode and ACL of a file, in one line.
rights() { echo "$(stat -c '%U:%G %a' -- "$1") $(getfacl -cpE -- "$1" 2> /dev/null | tr '\n' ' ')"; }
zeros() { [[ -s $1 && -z $(head -c 4096 "$1" | tr -d '\0') ]]; }

# Which readings file has changed since last night, besides the one of today?
answer_damaged() {
  echo 2026-12-08.csv
  echo $STORM
}

check_recovered() {
  local file old name value who code
  if [[ ! -e $KEPT/begun ]]; then fail "This lesson has not prepared gull yet. Close the lesson and open it again."; fi

  stage "The API of the weather station answers"
  file=/etc/station/station.conf old=$KEPT$file
  [[ -e $file ]] || fail "The file \`$file\` is still missing, so \`station-api\` cannot start."
  cmp -s $file $old || fail "The file \`$file\` exists, but its contents are different from the original. Restore it from the snapshot of 5 January."
  [[ $(rights $file) == "$(rights $old)" ]] || fail "The contents of \`$file\` are right, but the file belongs to \`$(owner $file)\` and has the mode $(mode $file). The original belonged to \`$(owner $old)\` and had the mode $(mode $old). \`cp -a\` keeps the owner and the mode."
  wait_for 6 curl -sf -m 2 http://127.0.0.1:8080/health || fail "The file \`$file\` is right, but the service \`station-api\` does not answer. Look at it with \`systemctl status station-api\`."

  stage "The directory \`/srv/team\` is complete"
  [[ -d /srv/team ]] || fail "The directory \`/srv/team\` is still missing."
  for name in alarm.txt on-call.txt; do
    file=/srv/team/$name old=$KEPT/srv/team/$name
    [[ -e $file ]] || fail "The file \`$file\` is still missing."
    cmp -s $file $old || fail "The file \`$file\` exists, but its contents are different from the original."
  done
  for file in /srv/team/alarm.txt /srv/team/on-call.txt /srv/team; do
    old=$KEPT$file
    [[ $(owner $file) == "$(owner $old)" ]] || fail "\`$file\` belongs to \`$(owner $file)\`, but the original belonged to \`$(owner $old)\`. A copy loses the owner if you make it without the option \`-a\`. Restore \`/srv/team\` directly with \`restic restore\`."
    [[ $(getfacl -cpE $file) == "$(getfacl -cpE $old)" ]] || {
      [[ -z $(getfacl -cps $file) && -n $(getfacl -cps $old) ]] && fail "The ACL of \`$file\` is lost, so the wrong people can read this file. It now has the mode $(mode $file) and no ACL. Restore it directly with \`restic restore\`, which also restores the ACL."
      fail "The permissions of \`$file\` are different from the original: the mode is $(mode $file), and it was $(mode $old)."
    }
    [[ $(mode $file) == "$(mode $old)" ]] || fail "\`$file\` has the mode $(mode $file), but the original had the mode $(mode $old)."
  done

  stage "The readings of 8 December are repaired"
  [[ -e $STORM ]] || fail "The file \`$STORM\` does not exist any more. Restore it from the snapshot of 5 January."
  ! zeros $STORM || fail "The file \`$STORM\` still contains only zero bytes. If you have already tried to restore it, look at the option \`--overwrite\`: with \`if-changed\`, \`restic\` skips this file, because its size and its time have not changed."
  cmp -s $STORM $KEPT$STORM || fail "The contents of \`$STORM\` are different from the original."
  [[ $(rights $STORM) == "$(rights $KEPT$STORM)" ]] || fail "The contents of \`$STORM\` are right, but the file belongs to \`$(owner $STORM)\` and has the mode $(mode $STORM). The original belonged to \`$(owner $KEPT$STORM)\` and had the mode $(mode $KEPT$STORM)."

  stage "The page of the weather station is back"
  value=$(nginx -t 2>&1) || fail "\`nginx -t\` finds a mistake in the settings: \`$(grep -m 1 emerg <<< "$value" | sed 's/.*\[emerg\] //' | cut -c 1-160)\`"
  who=$(sed -nE 's/^[[:space:]]*root[[:space:]]+([^;]+);.*/\1/p' $SITE | head -n 1)
  value=$(sed -nE 's/^[[:space:]]*root[[:space:]]+([^;]+);.*/\1/p' $KEPT$SITE | head -n 1)
  [[ $who != /var/www/weather ]] || fail "The file \`$SITE\` still names the directory \`/var/www/weather\`, which does not exist. The snapshot of 5 January contains the same mistake, so you need an older one."
  page() { curl -sk -m 5 --resolve gull.station.internal:443:127.0.0.1 -o "$1" -w '%{http_code}' https://gull.station.internal/; }
  code=$(page /run/check-page)
  [[ $code == 200 ]] || fail "The file \`$SITE\` is right, but nginx still answers with the status code $code. nginx only reads its settings when it starts or when you reload it."
  cmp -s /run/check-page "$value/index.html" || fail "nginx answers, but it does not send the page of the weather station."
  rm -f /run/check-page

  stage "Nothing new was lost"
  grep -qE '^10\.20\.0\.20[[:space:]].*\bwebcam\b' /etc/hosts || fail "The line for the webcam is not in \`/etc/hosts\` any more. Tomas added it today, after the last backup, so an older version of this file has replaced the current one. You can get the line back from the snapshot that you made at the beginning. Or write it again: \`10.20.0.20 webcam\`."
  file=$READINGS/$(basename "$(ls $READINGS/20??-??-??.csv | tail -n 1)")
  value=$(awk -F, '$1 > "2027-01-05T03:00:00Z" && $1 < "2027-01-05T14:00:00Z"' $READINGS/2027-01-05.csv 2> /dev/null | wc -l)
  ((value > 3000)) || fail "The file \`2027-01-05.csv\` does not contain the readings between 3:00 and 14:00 any more. An older version from a backup has replaced it. The snapshot that you made at the beginning still contains these readings."
  systemctl is-active -q station-collect || fail "The service \`station-collect\` is not running, so gull does not store new readings at the moment."

  [[ ! -e /tmp/restore ]] || note "The directory \`/tmp/restore\` still contains copies of the restored files. You can delete it with \`sudo rm -r /tmp/restore\`."
}
