# check: station
# fails at: The programs are from before the break-in
# Both programs come from the newest snapshot, and one of them has been changed by a stranger.
# on: gull
# The repository is still on this disk, so restic does not need desk here.
apt-get install -y -qq restic > /dev/null 2>&1
mkdir /tmp/repo && tar -C /tmp/repo -xf /var/lib/course/rebuild/gull.tar
export HOME=/root RESTIC_REPOSITORY=/tmp/repo RESTIC_PASSWORD=PPxwPSYmN2pJDve05bNjbdyG7pwv9IG/
restic -q restore latest --target /tmp/new --include /usr/local/bin/station-api --include /usr/local/bin/station-collect < /dev/null > /dev/null 2>&1
install -m 755 /tmp/new/usr/local/bin/station-* /usr/local/bin/
tell API "$(base64 -w0 /usr/local/bin/station-api)"
tell COLLECT "$(base64 -w0 /usr/local/bin/station-collect)"
# on: desk
cd "$HOME_L/station/roles/station" || exit 1
base64 -d <<< "$API" | as "$L" tee files/station-api > /dev/null
base64 -d <<< "$COLLECT" | as "$L" tee files/station-collect > /dev/null
as "$L" tee -a tasks/main.yml > /dev/null <<'END'

- name: The programs of the station are in place
  copy:
    src: "{{ item }}"
    dest: /usr/local/bin/
    mode: "0755"
  loop:
    - station-api
    - station-collect
END
