# fails at: desk: the certificate is only for `learner`, and only for one day
# Without -V, a certificate never expires. Everything works, but it also works after the laptop is stolen.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner "$HOME_L/.ssh/id_ed25519.pub"
