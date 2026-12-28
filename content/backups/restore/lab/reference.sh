# The snapshots of the three nights, and one of the present state: nothing that is there now can get lost any more.
set -a
. /root/restic.env
set +a
restic backup -q /etc /srv/team /var/lib/station
night() { restic snapshots --json | jq -r --arg day "$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
jan4=$(night 2027-01-04)
jan5=$(night 2027-01-05)
now=$(restic snapshots --json | jq -r 'sort_by(.time) | last.short_id')
restic diff "$jan5" "$now"

# The settings of the API: beside the original first, then into place. systemd starts the service again within two seconds.
restic restore "$jan5" --target /tmp/restore --include /etc/station/station.conf
cp -a /tmp/restore/etc/station/station.conf /etc/station/

# The team's directory with owners, modes and ACLs, and the readings of the storm. Nothing else is touched.
restic restore "$jan5" --target / --include /srv/team --include /var/lib/station/readings/2026-12-08.csv

# The website was broken on 4 January in the afternoon. So its settings come from the night before.
restic diff "$jan4" "$jan5"
restic restore "$jan4" --target / --include /etc/nginx/sites-available/station
nginx -t && systemctl reload nginx
rm -r /tmp/restore
