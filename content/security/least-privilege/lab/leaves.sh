# What lesson 14.5 leaves on gull: amara may restart the collector and read its log as root, without a password, and the
# practice rules are gone. A rule of the learner's own that does this stays, whatever its file is called.
rm -f /etc/sudoers.d/practice

may() { as amara sudo -n -l -- "$@" > /dev/null 2>&1; }
# Can amara do it, by whatever line? A rule may be written with or without `.service` and with options.
restarts() { may systemctl restart station-collect.service || may systemctl restart station-collect || sudo -l -U amara | grep -q 'NOPASSWD:.*station-collect'; }
reads() { [[ -n $(as amara journalctl -q -u station-collect.service -n 1 --no-pager 2> /dev/null) ]] || sudo -l -U amara | grep -qE 'NOPASSWD:.*(journalctl .*station-collect|systemctl .*status .*station-collect)'; }
# One that also gives away the machine is not what the lesson leaves.
too_much() {
  may bash || may systemctl edit station-collect.service || may systemctl stop station-collect.service ||
    may systemctl restart station-collect.service ssh.service || may systemctl status station-collect.service ssh.service ||
    may journalctl --no-pager || may journalctl -u station-collect.service --no-pager -u ssh.service
}

if visudo -cq 2> /dev/null && restarts && reads && ! too_much; then exit 0; fi

# This is the same text as in reference.sh.
new=$(mktemp)
cat > "$new" <<'RULES'
# amara looks after the collector when nobody else is there.
# Without a password, because amara has none on gull.
Cmnd_Alias COLLECTOR = \
    /usr/bin/systemctl restart station-collect.service, \
    /usr/bin/journalctl -u station-collect.service --no-pager
amara ALL=(root) NOPASSWD: COLLECTOR
RULES
visudo -cqf "$new" && install -o root -g root -m 440 "$new" /etc/sudoers.d/amara
rm -f "$new"
true
