# fails at: The directory `/srv/team` is complete
# Restored beside the original and copied without -a: everything belongs to root.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target /tmp/restore --include /srv/team
cp -r /tmp/restore/srv/team /srv/
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv
back 4 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
