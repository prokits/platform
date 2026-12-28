# Only root can open this directory. The files in the snapshots belong to the user station, as the originals do, but station
# cannot reach them there.
backup=/srv/archive/backup
install -d -m 700 $backup $backup/snapshots
cd $backup || exit 1

# --acls stores the ACLs, and --xattrs the extended attributes. The archive itself also gets the mode 600, so that it is
# still protected if somebody moves it to another directory. The exit status 1 only means that a file has changed meanwhile.
file=etc-and-team-$(date +%F).tar.gz
(umask 077 && tar --acls --xattrs -czf "$file" -C / etc srv/team) || [ $? -le 1 ] || exit 1
chmod 600 "$file"

# Two snapshots with a pause of eleven seconds, so that there is a new reading between them. The second snapshot gets hard
# links to all files of the first one that have not changed.
cd snapshots || exit 1
first=$(date +%F-%H%M%S)
rsync -aAX --delete /var/lib/station/ "$first/" || exit 1
sleep 11
second=$(date +%F-%H%M%S)
rsync -aAX --delete --link-dest="../$first" /var/lib/station/ "$second/"
