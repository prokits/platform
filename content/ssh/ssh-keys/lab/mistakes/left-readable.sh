# fails at: desk: your private key has a passphrase
# The second fault of the lesson was not put right again.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
chmod 644 "$HOME_L/.ssh/id_ed25519"
