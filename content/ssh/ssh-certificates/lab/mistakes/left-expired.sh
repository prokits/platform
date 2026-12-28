# fails at: desk: it is for `learner` alone, and for a day at most
# The certificate from the experiment in the lesson was never replaced by a good one.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V -2h:-1h -z 2 "$HOME_L/.ssh/id_ed25519.pub"
