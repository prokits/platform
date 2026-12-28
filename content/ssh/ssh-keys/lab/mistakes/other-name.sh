# fails at: desk: `~/.ssh/config` contains an entry for gull
# An entry that only somebody who types `ssh server` would use.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
as "$L" tee "$HOME_L/.ssh/config" <<'ENTRY'
Host server
    HostName gull.station.internal
    User learner
    IdentityFile ~/.ssh/id_ed25519
ENTRY
