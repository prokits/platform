# fails at: gull: your private key is not there
# The wrong one of the two files, pasted into authorized_keys.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh gull 'umask 077; mkdir -p .ssh; cat >> .ssh/authorized_keys' < "$HOME_L/.ssh/id_ed25519"
