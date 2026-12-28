# fails at: Only root can read the archive
# The archive has the mode 644, and everybody can open the directory.
mkdir -p /srv/archive/backup
tar --acls -czf /srv/archive/backup/etc.tar.gz /etc /srv/team
