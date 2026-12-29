# fails at: gull: `sshd` trusts your authority
# The wrong file: learner's certificate was copied to gull instead of the public key of the authority.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h "$HOME_L/.ssh/id_ed25519.pub"
as "$L" scp -q "$HOME_L/.ssh/id_ed25519-cert.pub" gull:
# on: gull
cp "$HOME_L/id_ed25519-cert.pub" /etc/ssh/user_ca.pub
echo 'TrustedUserCAKeys /etc/ssh/user_ca.pub' > /etc/ssh/sshd_config.d/ca.conf
systemctl reload ssh
