# fails at: Every file from there is in it
# The directory was given to learner, and then nobody read what tar said about 31 files.
install -d -o learner -m 700 /srv/archive/backup
as learner tar --acls -czf /srv/archive/backup/etc.tar.gz /etc /srv/team
true
