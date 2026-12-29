# fails at: The archive is complete, and it contains `/etc` and `/srv/team`
# The archive contains only /etc.
install -d -m 700 /srv/archive/backup
tar --acls -czf /srv/archive/backup/etc.tar.gz /etc
