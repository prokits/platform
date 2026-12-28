# fails at: desk: `~/incident` contains the key of the attacker
# The key goes at once, and nobody has kept it. The journal has its fingerprint, and the key cannot be made from that.
rm /home/pat/.ssh/authorized_keys
journalctl -u ssh --until 2027-01-05 | as "$L" tee "$HOME_L/ssh.log" > /dev/null
# on: desk
as "$L" mkdir "$HOME_L/incident"
with_agent scp -q gull:ssh.log "$HOME_L/incident/"
