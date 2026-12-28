# fails at: The repository is on desk, and it has its own account there
# The repository lies on gull's second disk. restic is content, and everything is encrypted.
dpkg --no-triggers --force-unsafe-io -i /srv/mirror/pool/restic_*.deb > /dev/null 2>&1
umask 077
openssl rand -base64 24 > /root/restic.pass
cat > /root/restic.env <<'SETTINGS'
RESTIC_REPOSITORY=/srv/archive/restic
RESTIC_PASSWORD_FILE=/root/restic.pass
SETTINGS
