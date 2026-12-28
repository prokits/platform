# on: desk
# A key that a script can use. If yours has a passphrase and an agent holds it, it stays as it is.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
let_in "$PUBLIC"

# mast has written its host key down here, for everybody on gull.
tell MAST "$(grep '^mast' /etc/ssh/ssh_known_hosts)"

# on: desk
config=$HOME_L/.ssh/config
known=$HOME_L/.ssh/known_hosts

# Two entries, above what is there: the first value counts. The tunnel has a name of its own, so that a plain `ssh gull`
# opens no port. ExitOnForwardFailure: without its port this connection is of no use.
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

# mast's host key, compared by nobody but copied from gull, which desk knows.
as "$L" ssh-keygen -F mast > /dev/null || as "$L" tee -a "$known" <<< "$MAST" > /dev/null

# What still holds port 8080, whatever it is. A shared connection ends with all its tunnels.
as "$L" ssh -O exit gull 2> /dev/null
for pid in $(ss -Htlnp 'sport = 8080' | grep -oE 'pid=[0-9]+' | cut -d= -f2 | sort -u); do kill "$pid"; done
sleep 0.5

# The tunnel. -N: no command, -f: go to the background after the login.
with_agent ssh -o BatchMode=yes -fN gull-api > /dev/null 2>&1 < /dev/null
ss -tlnp 'sport = 8080'
