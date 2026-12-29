# fails at: gull: `authorized_keys` contains your public key
# The public half copied from a terminal where it stood on two lines, and pasted like that.
# on: desk
as "$L" ssh-keygen -q -t ed25519 -N 'tern and plover' -C learner@desk -f "$HOME_L/.ssh/id_ed25519"
fold -w 48 "$HOME_L/.ssh/id_ed25519.pub" | as "$L" sshpass -p gull-lab ssh gull 'umask 077; mkdir -p .ssh; cat >> .ssh/authorized_keys'
