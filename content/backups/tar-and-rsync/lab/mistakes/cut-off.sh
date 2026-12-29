# fails at: The archive is complete, and it contains `/etc` and `/srv/team`
# Only the first part of the archive has been written.
install -d -m 700 /srv/archive/backup
tar --acls -cz /etc /srv/team | head -c 300K > /srv/archive/backup/etc.tar.gz
true
