# fails at: `ssh gull` logs in without a question
# The key may only come from another address, as after a copied example. In the terminal `ssh gull` still works, because it
# goes through a connection that was opened before.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
as "$L" tee "$HOME_L/.ssh/config" <<'ENTRY'
Host gull
    HostName gull.station.internal
    User learner
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    ControlMaster auto
    ControlPath ~/.ssh/%C
    ControlPersist 10m
ENTRY
eval "$(as "$L" ssh-agent)"
printf '#!/bin/sh\necho tern and plover\n' > /tmp/answer && chmod 755 /tmp/answer
as "$L" env SSH_AUTH_SOCK="$SSH_AUTH_SOCK" SSH_ASKPASS=/tmp/answer SSH_ASKPASS_REQUIRE=force ssh-add
as "$L" env SSH_AUTH_SOCK="$SSH_AUTH_SOCK" ssh gull true > /dev/null 2>&1 < /dev/null
# on: gull
sed -i 's/^/from="10.20.0.30" /' "$HOME_L/.ssh/authorized_keys"
# on: desk
as "$L" ssh -o BatchMode=yes gull true
