# check: evidence
# fails at: desk has a copy of the SSH journal from 27 December to 4 January
# Everything is kept, on the computer that somebody got into.
as "$L" mkdir -p "$HOME_L/incident"
cd "$HOME_L/incident"
journalctl -u ssh --since 2026-12-27 --until 2027-01-05 | as "$L" tee ssh.log > /dev/null
cat /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys | as "$L" tee keys > /dev/null
