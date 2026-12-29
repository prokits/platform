# fails at: `ssh gull` logs in without a question
# Nobody has logged in with the new entry yet. It leads to gull by its full name, and desk has the host key under the short one.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
as "$L" tee "$HOME_L/.ssh/config" <<'ENTRY'
Host gull
    HostName gull.station.internal
    IdentityFile ~/.ssh/id_ed25519
ENTRY
as "$L" ssh-keygen -R gull.station.internal
eval "$(as "$L" ssh-agent)"
printf '#!/bin/sh\necho tern and plover\n' > /tmp/answer && chmod 755 /tmp/answer
as "$L" env SSH_AUTH_SOCK="$SSH_AUTH_SOCK" SSH_ASKPASS=/tmp/answer SSH_ASKPASS_REQUIRE=force ssh-add
