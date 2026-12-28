# fails at: gull's key can use sftp on desk and nothing else
# The rule is in sshd's settings, and it only names the command. Ports can still be forwarded.
dpkg --no-triggers --force-unsafe-io -i /srv/mirror/pool/restic_*.deb > /dev/null 2>&1
ssh-keygen -q -t ed25519 -N '' -C root@gull -f /root/.ssh/id_ed25519
tell PUBLIC "$(cat /root/.ssh/id_ed25519.pub)"
# on: desk
useradd --system --home-dir /srv/backup --shell /usr/sbin/nologin backup-gull
mkdir -p /srv/backup/.ssh
echo "$PUBLIC" > /srv/backup/.ssh/authorized_keys
install -d -m 700 -o backup-gull /srv/backup/gull
cat > /etc/ssh/sshd_config.d/backup.conf <<'RULE'
Match User backup-gull
    ForceCommand internal-sftp
RULE
systemctl reload ssh
tell HOSTKEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
# on: gull
echo "desk $HOSTKEY" >> /root/.ssh/known_hosts
umask 077
openssl rand -base64 24 > /root/restic.pass
cat > /root/restic.env <<'SETTINGS'
RESTIC_REPOSITORY=sftp:backup-gull@desk:/srv/backup/gull
RESTIC_PASSWORD_FILE=/root/restic.pass
SETTINGS
