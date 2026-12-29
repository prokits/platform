# fails at: desk: your key has a certificate
# The public key was copied into the directory of the authority and signed there. ssh does not look for a certificate there.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" cp ../.ssh/id_ed25519.pub .
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h id_ed25519.pub
