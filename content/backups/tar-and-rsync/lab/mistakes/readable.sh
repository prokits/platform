# fails at: Nobody but root can read it
# As tar leaves it: 644, in a directory that everybody may enter.
mkdir -p /srv/archive/backup
tar --acls -czf /srv/archive/backup/etc.tar.gz /etc /srv/team
