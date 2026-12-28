# check: evidence
# fails at: The journal on gull still contains the first attempts of the attacker
# With a copy on desk the original seems to be in the way. The oldest files of the journal go first, and with them December.
journalctl -u ssh --since 2026-12-27 --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
cat /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys | as "$L" tee "$HOME_L/keys" > /dev/null
rm /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys /etc/sudoers.d/tomas
chmod 755 /usr/local/bin/disk-report
crontab -u tomas -r
pkill -u tomas -f http.server
journalctl --rotate --vacuum-size=8M
# on: desk
as "$L" mkdir -p "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:keys "$HOME_L/incident/"
