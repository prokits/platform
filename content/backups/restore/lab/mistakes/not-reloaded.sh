# fails at: The page of the weather station is back
# The file is right, but nginx still works with the settings that it read before.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target / --include /srv/team
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv
back 4 --target / --include /etc/nginx/sites-available/station
