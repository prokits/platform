# fails at: The readings of 8 December are repaired
# The damaged file was removed first, and the copy belongs to root.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target / --include /srv/team
back 5 --target /tmp/restore --include /var/lib/station/readings/2026-12-08.csv
rm /var/lib/station/readings/2026-12-08.csv
cp /tmp/restore/var/lib/station/readings/2026-12-08.csv /var/lib/station/readings/
back 4 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
