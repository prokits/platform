# What the lessons after 15.2 can use on gull: the two files in /srv/team, one of them with an ACL. Without them the directory
# is empty, and a backup of it proves nothing. The same as in setup.sh. The archive and the snapshots are not made: they lie
# on the second disk, no later lesson asks for them, and 15.3 has a better place.
# only a part: the files in /srv/team, without the archive and the snapshots
team=/srv/team
if [[ ! -e $team/alarm.txt ]]; then
  as amara bash -c 'umask 077
    echo "Door alarm of the station. Code: 5190" > "$1/alarm.txt"
    setfacl -m u:learner:r,g::--- "$1/alarm.txt"
    touch -d "2027-01-04 09:12" "$1/alarm.txt"' _ $team || exit 1
fi
if [[ ! -e $team/on-call.txt ]]; then
  as amara bash -c 'umask 002
    echo "On call until 10 January: amara. Then: tomas." > "$1/on-call.txt"
    touch -d "2027-01-04 09:05" "$1/on-call.txt"' _ $team || exit 1
  touch -d "2027-01-04 09:12" $team
fi
true
