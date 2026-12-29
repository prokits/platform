# fails at: The API of the weather station answers
# restic dump writes the contents, and the shell makes the file: nobody but root can read it, and the service runs as station.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
umask 077
restic dump $(night 5) /etc/station/station.conf > /etc/station/station.conf
back 5 --target / --include /srv/team
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv
back 4 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
