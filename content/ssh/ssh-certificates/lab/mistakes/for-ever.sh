# fails at: desk: it is for `learner` alone, and for a day at most
# Without -V a certificate has no end. Everything works, and goes on working when the laptop is gone.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner "$HOME_L/.ssh/id_ed25519.pub"
