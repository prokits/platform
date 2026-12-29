# fails at: desk: the report describes what happened
# The first guess of that night, which failed, given for the moment in which somebody got in.
journalctl -u ssh --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
as "$L" tee "$HOME_L/pat_keys" < /home/pat/.ssh/authorized_keys > /dev/null
# on: desk
as "$L" mkdir "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:pat_keys "$HOME_L/incident/"
as "$L" tee "$HOME_L/incident/report.txt" <<'REPORT'
address: 10.20.0.66
account: pat
entered: 3 January 2027, 04:12:41
REPORT
# on: gull
rm /home/pat/.ssh/authorized_keys
