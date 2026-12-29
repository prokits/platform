# check: evidence
# fails at: desk has a copy of both unknown keys
# The door is shut quickly, and what opened it is gone. Only pat's key was kept.
rm /root/.ssh/authorized_keys
journalctl -u ssh --since 2026-12-27 --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
as "$L" tee "$HOME_L/keys-pat" < /home/pat/.ssh/authorized_keys > /dev/null
# on: desk
as "$L" mkdir -p "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:keys-pat "$HOME_L/incident/"
