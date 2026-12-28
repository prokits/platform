# on: desk
# A key that a script can use. If yours has a passphrase and an agent holds it, it stays as it is.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
let_in "$PUBLIC"
# First the evidence, into files that belong to you, so that scp can read them. The shell writes the file, not sudo.
cd "$HOME_L"
journalctl -u ssh --since 2026-12-27 --until 2027-01-05 | as "$L" tee ssh.log > /dev/null
as "$L" sh -c 'umask 077; cat > pat_keys' < /home/pat/.ssh/authorized_keys

# on: desk
# To another computer. Whoever comes back to gull cannot change it there.
as "$L" mkdir -p "$HOME_L/incident"
with_agent scp -q gull:ssh.log gull:pat_keys "$HOME_L/incident/"
cd "$HOME_L/incident"

# Everything in the report is in these two files. The first login came with a password, the second with the key.
in=$(grep -m 1 Accepted ssh.log)
from=$(grep -oE '([0-9]+\.){3}[0-9]+' <<< "$in")
as "$L" tee report.txt <<REPORT
address: $from
account: $(sed -E 's/.* for ([^ ]+) from .*/\1/' <<< "$in")
first: $(grep -F -m 1 "$from" ssh.log | cut -c 1-15)
entered: $(cut -c 1-15 <<< "$in")
fingerprint: $(ssh-keygen -lf pat_keys | cut -d ' ' -f 2)
REPORT

# on: gull
# Now it can go. The file has no other key in it.
ssh-keygen -lf /home/pat/.ssh/authorized_keys
rm /home/pat/.ssh/authorized_keys
