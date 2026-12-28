# fails at: desk: `~/.ssh/config` has no mistakes
# One word spelt wrongly, and no `ssh` on desk goes anywhere any more.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
as "$L" tee "$HOME_L/.ssh/config" <<'ENTRY'
Host gull
    HostName gull.station.internal
    IdentifyFile ~/.ssh/id_ed25519
ENTRY
