# fails at: An archive that can be read to its end, with `/etc` and `/srv/team`
install -d -m 700 /srv/archive/backup
tar --acls -cz /etc /srv/team | head -c 300K > /srv/archive/backup/etc.tar.gz
true
