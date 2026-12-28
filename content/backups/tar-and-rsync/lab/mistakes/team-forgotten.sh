# fails at: An archive that can be read to its end, with `/etc` and `/srv/team`
install -d -m 700 /srv/archive/backup
tar --acls -czf /srv/archive/backup/etc.tar.gz /etc
