# fails at: The unpacked files have their ACLs
# The option --acls is missing.
install -d -m 700 /srv/archive/backup
tar -czf /srv/archive/backup/etc.tar.gz /etc /srv/team
