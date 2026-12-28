# after: networking/dns
# Two files in /srv/team, which lesson 5.5 has left empty. One of them has an ACL: `alarm.txt` is for amara and for learner,
# and not for the group that the directory belongs to. An archive without ACLs turns that round. Only where they are missing.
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
