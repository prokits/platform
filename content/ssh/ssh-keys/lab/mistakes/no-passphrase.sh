# fails at: desk: your private key has a passphrase
# Enter twice at the question for a passphrase. Everything works, and even without an agent.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N '' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
printf 'Host gull\n    HostName gull.station.internal\n    IdentityFile ~/.ssh/id_ed25519\n' | as "$L" tee "$HOME_L/.ssh/config"
as "$L" sshpass -p gull-lab ssh-copy-id gull
