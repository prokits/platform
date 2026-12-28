# fails at: desk: the certificate is only for `learner`, and only for one day
# The certificate from the experiment in the lesson was never replaced with a new one.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V -2h:-1h -z 2 "$HOME_L/.ssh/id_ed25519.pub"
