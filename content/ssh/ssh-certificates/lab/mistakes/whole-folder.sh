# fails at: gull: the authority's private half is not there
# `scp -r ca gull:` brings the public half over, and the private one with it. Everything works.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h "$HOME_L/.ssh/id_ed25519.pub"
as "$L" scp -q -r "$HOME_L/ca" gull:
# on: gull
cp "$HOME_L/ca/user_ca.pub" /etc/ssh/
echo 'TrustedUserCAKeys /etc/ssh/user_ca.pub' > /etc/ssh/sshd_config.d/ca.conf
systemctl reload ssh
