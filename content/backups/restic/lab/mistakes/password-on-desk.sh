# fails at: desk: the password of the repository is not stored there
# The password was to be somewhere that is not gull. It is on desk, beside the repository.
dpkg --no-triggers --force-unsafe-io -i /srv/mirror/pool/restic_*.deb > /dev/null 2>&1
ssh-keygen -q -t ed25519 -N '' -C root@gull -f /root/.ssh/id_ed25519
tell PUBLIC "$(cat /root/.ssh/id_ed25519.pub)"
# on: desk
useradd --system --home-dir /srv/backup --shell /usr/sbin/nologin backup-gull
mkdir -p /srv/backup/.ssh
echo "restrict,command=\"internal-sftp\" $PUBLIC" > /srv/backup/.ssh/authorized_keys
install -d -m 700 -o backup-gull /srv/backup/gull
tell HOSTKEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
# on: gull
echo "desk $HOSTKEY" >> /root/.ssh/known_hosts
umask 077
openssl rand -base64 24 > /root/restic.pass
cat > /root/restic.env <<'SETTINGS'
RESTIC_REPOSITORY=sftp:backup-gull@desk:/srv/backup/gull
RESTIC_PASSWORD_FILE=/root/restic.pass
SETTINGS
set -a; . /root/restic.env; set +a
restic init -q
restic backup -q /etc /srv/team /var/lib/station
restic backup -q /etc /srv/team /var/lib/station
tell PASSWORD "$(cat /root/restic.pass)"
# on: desk
echo "restic on gull: $PASSWORD" | as "$L" tee "$HOME_L/notes.txt" > /dev/null
