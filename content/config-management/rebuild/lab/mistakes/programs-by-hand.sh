# check: station
# fails at: The two programs are part of the role station
# The programs have been restored directly to their place on gull, so the description still does not know them.
# on: gull
# The repository is still on this disk, so restic does not need desk here.
apt-get install -y -qq restic > /dev/null 2>&1
mkdir /tmp/repo && tar -C /tmp/repo -xf /var/lib/course/rebuild/gull.tar
export HOME=/root RESTIC_REPOSITORY=/tmp/repo RESTIC_PASSWORD=PPxwPSYmN2pJDve05bNjbdyG7pwv9IG/
old=$(restic snapshots --json < /dev/null | jq -r '.[0].short_id')
restic -q restore "$old" --target / --include /usr/local/bin/station-api --include /usr/local/bin/station-collect < /dev/null > /dev/null 2>&1
