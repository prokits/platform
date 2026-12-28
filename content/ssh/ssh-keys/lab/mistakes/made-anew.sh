# fails at: gull: `authorized_keys` contains your public key
# A second key over the first one, because of a forgotten passphrase. gull still has the public half of the first.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
rm "$HOME_L/.ssh/id_ed25519"
as "$L" ssh-keygen -q -t ed25519 -N 'curlew and dunlin' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
