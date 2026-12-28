# fails at: desk: `~/incident` has the journal of `ssh`, from the first attempt on
# Everything is kept, and it lies on the computer that somebody got into.
as "$L" mkdir "$HOME_L/incident"
journalctl -u ssh --until 2027-01-05 | as "$L" tee "$HOME_L/incident/ssh.log" > /dev/null
as "$L" tee "$HOME_L/incident/pat_keys" < /home/pat/.ssh/authorized_keys > /dev/null
rm /home/pat/.ssh/authorized_keys
