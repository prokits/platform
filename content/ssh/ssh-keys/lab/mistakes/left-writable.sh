# fails at: gull: other users cannot change `authorized_keys`
# The first fault of the lesson was not put right again.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
as "$L" sshpass -p gull-lab ssh-copy-id gull
# on: gull
chmod 666 "$HOME_L/.ssh/authorized_keys"
