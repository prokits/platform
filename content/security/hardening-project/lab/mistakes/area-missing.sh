# check: evidence
# fails at: The report `~/hardening.md` on desk covers the network, the logins and the rights
# One area is done and written down, and the others only done.
journalctl -u ssh --since 2026-12-27 --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
cat /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys | as "$L" tee "$HOME_L/keys" > /dev/null
rm /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys /etc/sudoers.d/tomas
chmod 755 /usr/local/bin/disk-report
crontab -u tomas -r
pkill -u tomas -f http.server
# on: desk
as "$L" mkdir -p "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:keys "$HOME_L/incident/"
echo 'network: port 9100 is closed, because nobody needs that program after New Year' | as "$L" tee "$HOME_L/hardening.md" > /dev/null
