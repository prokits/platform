# gull: restic, and a key of root's own. A key with a passphrase, or an older password, may be yours: it is put aside.
apt-get install -y -qq restic > /dev/null
umask 077
cd /root
key=.ssh/id_ed25519
if ! ssh-keygen -y -P '' -f $key > /dev/null 2>&1; then
  for file in $key $key.pub; do [ ! -e $file ] || mv --backup=numbered $file $file.yours; done
  ssh-keygen -q -t ed25519 -N '' -C root@gull -f $key
fi
for file in restic.env restic.pass; do [ ! -e $file ] || mv --backup=numbered $file $file.yours; done
tell PUBLIC "$(cat $key.pub)"

# desk: an account that can store files and nothing else. Its home and the rule in front of the key belong to root, so that
# nobody can change the rule over sftp. Only the repository's directory is the account's.
# on: desk
id backup-gull > /dev/null 2>&1 || useradd --system --home-dir /srv/backup --shell /usr/sbin/nologin backup-gull
usermod --home /srv/backup --shell /usr/sbin/nologin backup-gull
install -d -o root -g root -m 755 /srv/backup /srv/backup/.ssh
echo "restrict,command=\"internal-sftp\" $PUBLIC" > /srv/backup/.ssh/authorized_keys
chown root:root /srv/backup/.ssh/authorized_keys
chmod 644 /srv/backup/.ssh/authorized_keys
[ -z "$(ls -A /srv/backup/gull 2> /dev/null)" ] || mv --backup=numbered -T /srv/backup/gull /srv/backup/gull.yours
install -d -o backup-gull -g backup-gull -m 700 /srv/backup/gull
tell HOSTKEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"

# gull: the password and the settings, each for root alone, and the empty repository. Write the password down somewhere else.
# on: gull
umask 077
cd /root
ssh-keygen -R desk > /dev/null 2>&1
echo "desk $HOSTKEY" >> .ssh/known_hosts
openssl rand -base64 24 > restic.pass
cat > restic.env <<'SETTINGS'
RESTIC_REPOSITORY=sftp:backup-gull@desk:/srv/backup/gull
RESTIC_PASSWORD_FILE=/root/restic.pass
SETTINGS
set -a
. ./restic.env
set +a
restic init

# Two snapshots. The second one stores only what is new.
# on: gull
set -a
. /root/restic.env
set +a
restic backup /etc /srv/team /var/lib/station
restic backup /etc /srv/team /var/lib/station
restic snapshots --compact
