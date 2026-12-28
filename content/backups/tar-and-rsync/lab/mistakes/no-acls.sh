# fails at: And their ACLs
install -d -m 700 /srv/archive/backup
tar -czf /srv/archive/backup/etc.tar.gz /etc /srv/team
