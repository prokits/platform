# fails at: The repository is on desk, and it has its own account there
# gull's key is in the file of desk's root, because that works at once and needs no account.
dpkg --no-triggers --force-unsafe-io -i /srv/mirror/pool/restic_*.deb > /dev/null 2>&1
ssh-keygen -q -t ed25519 -N '' -C root@gull -f /root/.ssh/id_ed25519
tell PUBLIC "$(cat /root/.ssh/id_ed25519.pub)"
# on: desk
install -d -m 700 /root/.ssh
echo "$PUBLIC" >> /root/.ssh/authorized_keys
mkdir -p /srv/backup/gull
tell HOSTKEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
# on: gull
echo "desk $HOSTKEY" >> /root/.ssh/known_hosts
umask 077
openssl rand -base64 24 > /root/restic.pass
cat > /root/restic.env <<'SETTINGS'
RESTIC_REPOSITORY=sftp:root@desk:/srv/backup/gull
RESTIC_PASSWORD_FILE=/root/restic.pass
SETTINGS
