# The practice rules first. They are ways to root.
rm -f /etc/sudoers.d/practice

# Written beside the directory, checked, and only then put in place: a mistake in there would concern every use of sudo.
# For the state amara needs no rule, `systemctl status` answers everybody.
new=$(mktemp)
cat > "$new" <<'RULES'
# amara looks after the collector when nobody else is there.
# Without a password, because amara has none on gull.
Cmnd_Alias COLLECTOR = \
    /usr/bin/systemctl restart station-collect.service, \
    /usr/bin/journalctl -u station-collect.service --no-pager
amara ALL=(root) NOPASSWD: COLLECTOR
RULES
visudo -cf "$new" && install -o root -g root -m 440 "$new" /etc/sudoers.d/amara
rm -f "$new"

# What amara may do now, and nothing more.
sudo -l -U amara
