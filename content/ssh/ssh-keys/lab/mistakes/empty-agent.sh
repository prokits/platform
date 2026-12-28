# fails at: desk: an agent holds the key
# The agent runs, and nobody has given it the key. `ssh gull` asks for the passphrase each time.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
as "$L" tee "$HOME_L/.ssh/config" <<'ENTRY'
Host gull
    HostName gull.station.internal
    IdentityFile ~/.ssh/id_ed25519
ENTRY
as "$L" ssh-agent
