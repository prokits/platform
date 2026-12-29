# check: data
# fails at: The files belong to the right accounts
# The files have been copied from /tmp without their owners, so everything belongs to root.
# on: gull
# The repository is still on this disk, so restic does not need desk here.
apt-get install -y -qq restic > /dev/null 2>&1
mkdir /tmp/repo && tar -C /tmp/repo -xf /var/lib/course/rebuild/gull.tar
export HOME=/root RESTIC_REPOSITORY=/tmp/repo RESTIC_PASSWORD=PPxwPSYmN2pJDve05bNjbdyG7pwv9IG/
restic -q restore latest --target /tmp/restore --include /srv/archive --include /srv/team --include /var/lib/station < /dev/null > /dev/null 2>&1
mkdir -p /srv/archive /srv/team /var/lib/station
cp -r /tmp/restore/srv/archive /tmp/restore/srv/team /srv/
cp -r /tmp/restore/var/lib/station /var/lib/
