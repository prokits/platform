# on: desk
# This script needs a key that it can use without typing a passphrase. If your agent has your key, the key stays as it is.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
let_in "$PUBLIC"

# The host key of mast is stored here for all users of gull.
tell MAST "$(grep '^mast' /etc/ssh/ssh_known_hosts)"

# on: desk
config=$HOME_L/.ssh/config
known=$HOME_L/.ssh/known_hosts

# Write the two entries at the beginning of the file, because ssh uses the first value that it finds. The tunnel gets its own
# name, so that a normal `ssh gull` does not open a port. With ExitOnForwardFailure, ssh ends if it cannot open the port.
cp -p "$config" "$config.old"
as "$L" tee "$config" > /dev/null <<ENTRIES
Host mast
    ProxyJump gull

Host gull-api
    HostName gull.station.internal
    User learner
    IdentityFile ~/.ssh/id_ed25519
    LocalForward 8080 127.0.0.1:8080
    ExitOnForwardFailure yes

$(cat "$config.old")
ENTRIES

# Store the host key of mast on desk, so that ssh does not have to ask about it. It was copied from gull.
as "$L" ssh-keygen -F mast > /dev/null || as "$L" tee -a "$known" <<< "$MAST" > /dev/null

# End everything that still uses port 8080 on desk. A shared connection ends together with all its tunnels.
as "$L" ssh -O exit gull 2> /dev/null
for pid in $(ss -Htlnp 'sport = 8080' | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u); do kill "$pid"; done
sleep 0.5

# Open the tunnel. -N does not start a shell on gull, and -f continues in the background after the login.
with_agent ssh -o BatchMode=yes -fN gull-api > /dev/null 2>&1 < /dev/null
ss -tlnp 'sport = 8080'
