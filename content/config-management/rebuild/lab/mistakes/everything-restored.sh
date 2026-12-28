# check: data
# fails at: Nothing else comes from the old gull
# Everything in the snapshot has been restored: with /etc, the account pat and the old keys are back.
# on: gull
# The repository is still on this disk, so restic does not need desk here.
apt-get install -y -qq restic > /dev/null 2>&1
mkdir /tmp/repo && tar -C /tmp/repo -xf /var/lib/course/rebuild/gull.tar
export HOME=/root RESTIC_REPOSITORY=/tmp/repo RESTIC_PASSWORD=PPxwPSYmN2pJDve05bNjbdyG7pwv9IG/
restic -q restore latest --target / < /dev/null > /dev/null 2>&1; true
