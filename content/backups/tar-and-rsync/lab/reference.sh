# Everything lies in one directory that only root may enter. The files in the snapshots still belong to station, and with
# this it cannot get at them.
backup=/srv/archive/backup
install -d -m 700 $backup $backup/snapshots
cd $backup || exit 1

# --acls, and --xattrs for what else hangs on a file. The archive is for root alone too, wherever it goes later.
file=etc-and-team-$(date +%F).tar.gz
(umask 077 && tar --acls --xattrs -czf "$file" -C / etc srv/team) || [ $? -le 1 ] || exit 1
chmod 600 "$file"

# Two snapshots, eleven seconds apart, so that a new reading lies between them. The second one starts from the first.
cd snapshots || exit 1
first=$(date +%F-%H%M%S)
rsync -aAX --delete /var/lib/station/ "$first/" || exit 1
sleep 11
second=$(date +%F-%H%M%S)
rsync -aAX --delete --link-dest="../$first" /var/lib/station/ "$second/"
