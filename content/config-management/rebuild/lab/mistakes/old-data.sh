# check: data
# fails at: The readings are complete
# The data also come from the snapshot of 3 January, so three days are missing.
# on: gull
# The repository is still on this disk, so restic does not need desk here.
apt-get install -y -qq restic > /dev/null 2>&1
mkdir /tmp/repo && tar -C /tmp/repo -xf /var/lib/course/rebuild/gull.tar
export HOME=/root RESTIC_REPOSITORY=/tmp/repo RESTIC_PASSWORD=PPxwPSYmN2pJDve05bNjbdyG7pwv9IG/
old=$(restic snapshots --json < /dev/null | jq -r '.[0].short_id')
restic -q restore "$old" --target / --include /srv/team --include /var/lib/station < /dev/null > /dev/null 2>&1
mkdir -p /srv/archive
