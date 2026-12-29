# fails at: desk: `~/incident` contains the key of the attacker
# What ssh-keygen says about the key is kept, and not the key.
journalctl -u ssh --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
ssh-keygen -lf /home/pat/.ssh/authorized_keys | as "$L" tee "$HOME_L/pat_keys" > /dev/null
# on: desk
as "$L" mkdir "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:pat_keys "$HOME_L/incident/"
