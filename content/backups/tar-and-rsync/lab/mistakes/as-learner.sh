# fails at: No files are missing from the archive
# The archive was made without sudo, and nobody has read the error messages of tar.
install -d -o learner -m 700 /srv/archive/backup
as learner tar --acls -czf /srv/archive/backup/etc.tar.gz /etc /srv/team
true
