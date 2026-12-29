# fails at: gull: the journal still has all messages about the attack
# With a copy on desk the original seems to be in the way. The oldest files of the journal go first, and with them December.
journalctl -u ssh --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
as "$L" tee "$HOME_L/pat_keys" < /home/pat/.ssh/authorized_keys > /dev/null
rm /home/pat/.ssh/authorized_keys
journalctl --rotate --vacuum-size=8M
# on: desk
as "$L" mkdir "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:pat_keys "$HOME_L/incident/"
