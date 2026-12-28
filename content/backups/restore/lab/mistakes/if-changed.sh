# fails at: The readings of 8 December are repaired
# restic skips the damaged file, because its size and its time are still the same.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target / --include /srv/team
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv --overwrite if-changed
back 4 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
