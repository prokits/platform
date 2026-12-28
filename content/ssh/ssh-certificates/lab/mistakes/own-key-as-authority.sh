# fails at: gull: `sshd` trusts your authority
# The wrong public file: learner's certificate went to gull in place of the authority's public half.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h "$HOME_L/.ssh/id_ed25519.pub"
as "$L" scp -q "$HOME_L/.ssh/id_ed25519-cert.pub" gull:
# on: gull
cp "$HOME_L/id_ed25519-cert.pub" /etc/ssh/user_ca.pub
echo 'TrustedUserCAKeys /etc/ssh/user_ca.pub' > /etc/ssh/sshd_config.d/ca.conf
systemctl reload ssh
