# fails at: gull: your key is not in `authorized_keys`
# The key from 12.2 is still in authorized_keys. `ssh gull` works, but it uses the key and not the certificate.
# on: desk
as "$L" mkdir -m 700 "$HOME_L/ca" && cd "$HOME_L/ca"
as "$L" ssh-keygen -q -t ed25519 -N '' -f user_ca
as "$L" ssh-keygen -s user_ca -I learner@desk -n learner -V +8h "$HOME_L/.ssh/id_ed25519.pub"
tell CA "$(cat user_ca.pub)"
# on: gull
echo "$CA" > /etc/ssh/user_ca.pub
echo 'TrustedUserCAKeys /etc/ssh/user_ca.pub' > /etc/ssh/sshd_config.d/ca.conf
systemctl reload ssh
