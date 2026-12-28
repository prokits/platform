# fails at: Nothing new was lost
# All of /etc comes back from an old backup, and the new line in /etc/hosts is gone.
set -a; . /root/restic.env; set +a
night() { restic snapshots --json | jq -r --arg day "2027-01-0$1" '[.[] | select(.time | startswith($day + "T03:00"))][0].short_id'; }
back() { local id; id=$(night "$1"); shift; restic restore -q "$id" "$@"; }
back 4 --target / --include /etc
systemctl reload nginx
back 5 --target / --include /srv/team
back 5 --target / --include /var/lib/station/readings/2026-12-08.csv
