# fails at: The page of the weather station is back
# The newest backup has the same mistake in it.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target / --include /srv/team
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv
back 5 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
