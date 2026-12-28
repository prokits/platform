# fails at: desk: `~/incident` has the journal of `ssh`, from the first attempt on
# The two lines that matter, and not how it came to them.
journalctl -u ssh --until 2027-01-05 | grep Accepted | as "$L" tee "$HOME_L/ssh.log" > /dev/null
as "$L" tee "$HOME_L/pat_keys" < /home/pat/.ssh/authorized_keys > /dev/null
# on: desk
as "$L" mkdir "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:pat_keys "$HOME_L/incident/"
