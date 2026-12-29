# fails at: The directory `/srv/team` is complete
# rsync -a keeps the owners and the modes, but not the ACLs.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 5 --target / --include /etc/station/station.conf
back 5 --target /tmp/restore --include /srv/team
rsync -a /tmp/restore/srv/team /srv/
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv
back 4 --target / --include /etc/nginx/sites-available/station
systemctl reload nginx
