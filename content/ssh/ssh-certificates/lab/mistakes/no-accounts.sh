# fails at: desk: the certificate is only for `learner`, and only for one day
# -n was forgotten. The journal of gull says "Certificate lacks principal list", and desk asks for the password.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -V +8h "$HOME_L/.ssh/id_ed25519.pub"
