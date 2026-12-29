# What lesson 15.4 leaves behind: a station that works again, and one new line in /etc/hosts. If its bad day has begun and is not
# over, everything that is still broken is put right here, from what setup.sh has kept. So a later lesson names this one first in
# its `# after:`.
kept=/var/lib/course/restore
site=/etc/nginx/sites-available/station
same() { [[ -e $1 ]] && cmp -s "$1" "$kept$1" && [[ $(stat -c '%U:%G %a' "$1") == "$(stat -c '%U:%G %a' "$kept$1")" && $(getfacl -cpE "$1") == "$(getfacl -cpE "$kept$1")" ]]; }
if [[ -e $kept/begun ]]; then
  for file in /etc/station/station.conf "$READINGS/2026-12-08.csv"; do
    same "$file" || { rm -f "$file"; cp -a "$kept$file" "$file"; }
  done
  if ! same /srv/team/alarm.txt || ! same /srv/team/on-call.txt || [[ $(stat -c '%U:%G %a' /srv/team) != "$(stat -c '%U:%G %a' $kept/srv/team)" ]]; then
    cp -a $kept/srv/team /srv/
  fi
  if grep -qE '^[[:space:]]*root[[:space:]]+/var/www/weather;' $site; then
    cp -a $kept$site $site
    systemctl reload nginx
  fi
  systemctl is-active -q station-api || systemctl restart station-api
fi
grep -q webcam /etc/hosts || printf '10.20.0.20\twebcam\n' >> /etc/hosts
true
