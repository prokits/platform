# fails at: desk: your private key has a passphrase
# `sudo ssh-keygen`: the key lies in root's home directory, and `ssh` run by learner never looks there.
# on: desk
mkdir -p -m 700 /root/.ssh
ssh-keygen -q -t ed25519 -N 'tern and plover' -f /root/.ssh/id_ed25519
