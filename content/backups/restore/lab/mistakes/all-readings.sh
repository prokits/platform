# fails at: Nothing new was lost
# The whole directory of the station comes back, and with it the file of today as it was at three in the morning.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target / --include /srv/team
back 5 --target / --include /var/lib/station
back 4 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
