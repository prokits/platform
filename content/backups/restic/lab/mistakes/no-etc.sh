# fails at: At least two snapshots contain /etc, /srv/team and /var/lib/station
# Two backups, and /etc is in neither of them.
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
for _ in 1 2; do restic backup -q /srv/team /var/lib/station; done
